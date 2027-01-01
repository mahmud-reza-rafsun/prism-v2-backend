import { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      user: {
        id: string;
        name: string;
        email: string;
        role: Role;
        distributionHouseId: string;
        regionId: string;
        areaId: string;
        territoryId: string;
        distributionPointId: string;
      };
    }
  }
}

export { };
