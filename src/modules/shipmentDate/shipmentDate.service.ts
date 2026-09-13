import { ShipmentDateStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";

// Helper Function: Generate valid target dates considering timezone & off-days
const getValidShipmentDates = async (
    offsetDays: number = 3,
    requiredDaysCount: number = 5
): Promise<Date[]> => {
    const validDates: Date[] = [];

    // Retrieve current date based on Asia/Dhaka time zone
    const now = new Date();
    const bdTimeStr = now.toLocaleDateString("en-US", { timeZone: "Asia/Dhaka" });
    const today = new Date(bdTimeStr);

    let currentDate = new Date(today);
    currentDate.setDate(today.getDate() + offsetDays);
    currentDate.setHours(0, 0, 0, 0);

    // Fetch off-days and closed dates from the database
    const offDatesFromDb = await prisma.shipmentDate.findMany({
        where: {
            OR: [
                { isOffDate: ShipmentDateStatus.TRUE },
                { isClosed: ShipmentDateStatus.TRUE },
            ],
        },
        select: { shipmentDate: true },
    });

    const offDateSet = new Set(
        offDatesFromDb.map(
            (item) => new Date(item.shipmentDate).toISOString().split("T")[0]
        )
    );

    while (validDates.length < requiredDaysCount) {
        const isFriday = currentDate.getDay() === 5; // Friday Check (5 = Friday)
        const dateString = currentDate.toISOString().split("T")[0];
        const isCustomOffDay = offDateSet.has(dateString);

        if (!isFriday && !isCustomOffDay) {
            validDates.push(new Date(currentDate));
        }

        currentDate.setDate(currentDate.getDate() + 1);
    }

    return validDates;
};

// 1. Auto Create & Get Valid Dates
const getOrAutoCreateShipmentDates = async (
    offsetDays: number = 3,
    requiredDaysCount: number = 5
) => {
    const validDates = await getValidShipmentDates(offsetDays, requiredDaysCount);

    const dateOperations = validDates.map((date) => {
        return prisma.shipmentDate.upsert({
            where: { shipmentDate: date },
            update: {},
            create: {
                shipmentDate: date,
                isClosed: ShipmentDateStatus.FALSE,
                isOffDate: ShipmentDateStatus.FALSE,
            },
        });
    });

    return await prisma.$transaction(dateOperations);
};

// 2. Get All Dates
const getAllShipmentDates = async () => {
    return await prisma.shipmentDate.findMany({
        orderBy: { shipmentDate: "asc" },
    });
};

// 3. Patch Status (Close / OffDate)
const updateShipmentDateStatus = async (
    id: string,
    payload: { isClosed?: ShipmentDateStatus; isOffDate?: ShipmentDateStatus }
) => {
    const isExist = await prisma.shipmentDate.findUnique({
        where: { id },
    });

    if (!isExist) {
        throw new AppError(status.NOT_FOUND, "Shipment date record not found");
    }

    return await prisma.shipmentDate.update({
        where: { id },
        data: {
            ...(payload.isClosed && { isClosed: payload.isClosed }),
            ...(payload.isOffDate && { isOffDate: payload.isOffDate }),
        },
    });
};

export const shipmentDateService = {
    getOrAutoCreateShipmentDates,
    getAllShipmentDates,
    updateShipmentDateStatus,
};
