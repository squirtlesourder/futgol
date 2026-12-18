# Migraciones de base de datos

Este proyecto no usa una herramienta de migraciones en el entregable. Para cambios posteriores al esquema inicial:

1. Crear un archivo numerado, por ejemplo `003_add_match_notes.sql`.
2. Escribirlo de forma idempotente cuando sea posible (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).
3. Probarlo en una base de staging con datos representativos.
4. Tomar un snapshot manual de Amazon RDS antes de aplicarlo.
5. Aplicarlo con TLS y registrar la versión en la bitácora de operaciones.

```bash
mysql --protocol=TCP -h <rds-endpoint> -u futgool_admin -p \
  --ssl-ca=/etc/ssl/certs/rds-global-bundle.pem < 003_add_match_notes.sql
```

`01_schema.sql` es destructivo (`DROP DATABASE IF EXISTS futgool`) y solo debe usarse para recrear una demo o un entorno de pruebas.
