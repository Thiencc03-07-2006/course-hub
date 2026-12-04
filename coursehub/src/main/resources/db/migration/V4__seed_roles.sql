-- Production-safe migration: seed core RBAC roles only (no demo user accounts or credentials)
INSERT IGNORE INTO roles (name, description) VALUES
    ('ROLE_STUDENT',    'Hoc vien - dang ky va hoc khoa hoc'),
    ('ROLE_INSTRUCTOR', 'Giang vien - tao va quan ly khoa hoc'),
    ('ROLE_ADMIN',      'Quan tri vien - toan quyen he thong');

