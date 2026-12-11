-- mcp.sql : tables used by the MCP server (mcp_server/)
--
-- mcp_plans      one row per proposed stock change. An AI assistant first creates a
--                PENDING plan (nothing changes yet), shows it to the user, and only
--                after the user confirms does it call commit_plan, which runs the real
--                stored procedure. This is the "plan/commit" pattern for writes.
-- mcp_audit_log  one row per tool call: who, which tool, which arguments, and the outcome.
--                Insert-only, like stock_movements.

IF OBJECT_ID(N'dbo.mcp_plans', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.mcp_plans (
        id              UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_mcp_plans_id DEFAULT NEWID(),
        created_by      NVARCHAR(100)    NOT NULL,
        action          VARCHAR(10)      NOT NULL,   -- RECEIVE / ISSUE
        product_id      INT              NOT NULL,
        quantity        INT              NOT NULL,
        reason          NVARCHAR(200)    NOT NULL,
        quantity_before INT              NOT NULL,   -- stock when the plan was made
        status          VARCHAR(12)      NOT NULL CONSTRAINT DF_mcp_plans_status DEFAULT 'PENDING',
        result_quantity INT              NULL,       -- stock after a successful commit
        error           NVARCHAR(400)    NULL,       -- why a commit failed
        created_at      DATETIME2(0)     NOT NULL CONSTRAINT DF_mcp_plans_created_at DEFAULT SYSUTCDATETIME(),
        expires_at      DATETIME2(0)     NOT NULL,
        decided_at      DATETIME2(0)     NULL,       -- when it was committed / cancelled / failed
        CONSTRAINT PK_mcp_plans PRIMARY KEY (id),
        CONSTRAINT FK_mcp_plans_product FOREIGN KEY (product_id) REFERENCES dbo.products (id),
        CONSTRAINT CK_mcp_plans_action   CHECK (action IN ('RECEIVE', 'ISSUE')),
        CONSTRAINT CK_mcp_plans_quantity CHECK (quantity > 0),
        CONSTRAINT CK_mcp_plans_status   CHECK (status IN ('PENDING', 'COMMITTING', 'COMMITTED', 'CANCELLED', 'FAILED'))
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_mcp_plans_created_by' AND object_id = OBJECT_ID(N'dbo.mcp_plans'))
    CREATE NONCLUSTERED INDEX IX_mcp_plans_created_by ON dbo.mcp_plans (created_by, created_at DESC);
GO

IF OBJECT_ID(N'dbo.mcp_audit_log', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.mcp_audit_log (
        id         BIGINT         IDENTITY(1,1) NOT NULL,
        logged_at  DATETIME2(3)   NOT NULL CONSTRAINT DF_mcp_audit_log_logged_at DEFAULT SYSUTCDATETIME(),
        actor      NVARCHAR(100)  NOT NULL,
        role       VARCHAR(20)    NOT NULL,
        tool       VARCHAR(50)    NOT NULL,
        arguments  NVARCHAR(2000) NOT NULL,   -- JSON, truncated
        outcome    VARCHAR(10)    NOT NULL,
        detail     NVARCHAR(400)  NULL,
        CONSTRAINT PK_mcp_audit_log PRIMARY KEY (id),
        CONSTRAINT CK_mcp_audit_log_outcome CHECK (outcome IN ('OK', 'DENIED', 'ERROR'))
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_mcp_audit_log_actor' AND object_id = OBJECT_ID(N'dbo.mcp_audit_log'))
    CREATE NONCLUSTERED INDEX IX_mcp_audit_log_actor ON dbo.mcp_audit_log (actor, logged_at DESC);
GO
