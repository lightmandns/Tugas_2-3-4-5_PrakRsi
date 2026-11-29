-- Pastikan kolom created_at memiliki default SYSUTCDATETIME() jika belum ada
IF NOT EXISTS (
    SELECT 1
    FROM sys.default_constraints dc
    INNER JOIN sys.columns c
        ON dc.parent_object_id = c.object_id
        AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.AUDIT_LOGS')
      AND c.name = 'created_at'
)
BEGIN
    ALTER TABLE dbo.AUDIT_LOGS
        ADD CONSTRAINT DF_AUDIT_LOGS_created_at DEFAULT SYSUTCDATETIME() FOR created_at;
END;
GO
-- Index untuk mempercepat filter dan pengurutan (created_at DESC, id DESC)
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.AUDIT_LOGS')
      AND name = 'IX_AUDIT_LOGS_CreatedAt_Id'
)
BEGIN
    CREATE INDEX IX_AUDIT_LOGS_CreatedAt_Id
        ON dbo.AUDIT_LOGS (created_at DESC, id DESC);
END;
GO
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.AUDIT_LOGS')
      AND name = 'IX_AUDIT_LOGS_UserId_TargetId'
)
BEGIN
    CREATE INDEX IX_AUDIT_LOGS_UserId_TargetId
        ON dbo.AUDIT_LOGS (user_id, target_table, target_id);
END;
GO
-- 2. Trigger Append-Only: menolak segala UPDATE dan DELETE pada dbo.AUDIT_LOGS
CREATE OR ALTER TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly
ON dbo.AUDIT_LOGS
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 50010, 'AUDIT_LOGS bersifat append-only.', 1;
END;
GO

DENY INSERT ON dbo.AUDIT_LOGS TO praktikum_user;
GRANT INSERT ON dbo.AUDIT_LOGS TO praktikum_user;



UPDATE dbo.AUDIT_LOGS
SET action = 'TAMPERED'
WHERE id = (SELECT TOP 1 id FROM dbo.AUDIT_LOGS);
DELETE FROM dbo.AUDIT_LOGS
WHERE id = (SELECT TOP 1 id FROM dbo.AUDIT_LOGS);