-- app_user.sql : limited database user for the deployed API (Azure SQL Database)
--
-- init_db.py does NOT run this file. After init_db.py has created the tables, run it once by
-- hand as the admin: Azure portal -> your database -> Query editor.
-- Replace the password before running it, and never commit the real one.
--
-- The API can read, run the stored procedures, and add categories and suppliers.
-- It can't change products or stock directly, or alter or drop tables.

CREATE USER inventory_app WITH PASSWORD = N'REPLACE_WITH_A_STRONG_PASSWORD';
GO

GRANT SELECT, EXECUTE ON SCHEMA::dbo TO inventory_app;
GRANT INSERT ON dbo.categories TO inventory_app;
GRANT INSERT ON dbo.suppliers  TO inventory_app;
GO
