-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('member', 'admin');

-- CreateEnum
CREATE TYPE "SpaceType" AS ENUM ('office', 'meeting_room', 'desk');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('confirmed', 'canceled', 'pending');

-- CreateEnum
CREATE TYPE "MembershipPlan" AS ENUM ('basic', 'premium', 'enterprise');

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole" USING "role"::text::"UserRole";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'member';

-- AlterTable
ALTER TABLE "Space" ALTER COLUMN "type" TYPE "SpaceType" USING "type"::text::"SpaceType";

-- AlterTable
ALTER TABLE "Booking" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Booking" ALTER COLUMN "status" TYPE "BookingStatus" USING "status"::text::"BookingStatus";
ALTER TABLE "Booking" ALTER COLUMN "status" SET DEFAULT 'confirmed';
ALTER TABLE "Booking" ALTER COLUMN "totalPrice" TYPE DECIMAL(65,30) USING "totalPrice"::decimal;

-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "plan" DROP DEFAULT;
ALTER TABLE "Membership" ALTER COLUMN "plan" TYPE "MembershipPlan" USING "plan"::text::"MembershipPlan";
ALTER TABLE "Membership" ALTER COLUMN "plan" SET DEFAULT 'basic';
