-- Phase 7.2 Migration (DOWN): Revert Notifications, Announcements, and Preferences
-- Reverts only the tables added in phase7_2_up.sql.

USE society_financial_db;

DROP TABLE IF EXISTS notification_preferences;
DROP TABLE IF EXISTS announcements;
DROP TABLE IF EXISTS notifications;
