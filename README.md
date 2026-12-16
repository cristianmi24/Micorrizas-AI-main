# Micorrizas AI

[Proyecto en AI Studio](https://ai.studio/apps/1c90ea32-cc53-4970-9213-7aef8f1db117).

## PostgreSQL en Neon

1. En [Neon](https://console.neon.tech/), crea una base de datos y copia su cadena de conexión agrupada desde **Connect**. Configúrala como `DATABASE_URL` en el backend. Mantén TLS habilitado.
2. Configura `JWT_SECRET` con un valor aleatorio propio. `GEMINI_API_KEY` es opcional.
3. El backend aplica [schema.sql](schema.sql) automáticamente. También puedes ejecutarlo en el editor SQL de Neon.

Consulta la [guía de conexión de Neon](https://neon.com/docs/connect/connect-from-any-app).

## Trasladar registros de MySQL

Haz una copia de seguridad de MySQL y pausa las escrituras durante el corte. Prepara una base Neon vacía. En tu entorno local o en un archivo `.env` excluido de Git, configura estas variables:

- `MYSQL_SOURCE_URL` con la conexión de MySQL que apunta a la base anterior, por ejemplo `mysql://usuario:clave@host:3306/micorrizas_ai`.
- `DATABASE_URL_UNPOOLED` con la cadena directa de Neon que aparece al desactivar el pool en **Connect**.
- `MYSQL_SOURCE_TIME_ZONE` con la zona horaria de los valores `DATETIME` de MySQL. El valor predeterminado es `UTC`. Usa, por ejemplo, `America/Bogota` si el servidor anterior guardaba hora colombiana.

```powershell
pnpm install --frozen-lockfile
pnpm run migrate:mysql
```

La copia incluye usuarios y sus hashes, lotes, predicciones y auditoría. El comando mantiene los identificadores, comprueba los conteos y confirma los cambios en una sola transacción. Si las tablas destino ya contienen registros, cancela la copia. Después, inicia el backend con la conexión a Neon y verifica el inicio de sesión y el historial antes de retirar el servicio MySQL.

## Desplegar con Vercel

1. Importa el repositorio como proyecto Vite. [vercel.json](vercel.json) configura el sitio, la API de Node.js y la función Python en el mismo proyecto.
2. Agrega `DATABASE_URL` con la conexión agrupada de Neon y `JWT_SECRET` con un valor aleatorio propio. `GEMINI_API_KEY` es opcional. Activa **Automatically expose System Environment Variables** en Vercel.
3. Si el despliegue usa **Deployment Protection**, activa **Protection Bypass for Automation** y habilita la variable del sistema correspondiente. La API la usa para llamar a la función Python del mismo despliegue.
4. Despliega el proyecto y abre `/api/health` desde su dominio. Inicia sesión con un usuario migrado o creado en Neon para probar predicciones y reentrenamiento.

El primer cálculo usa el modelo base incluido. Cada reentrenamiento guarda en Neon el CSV, el modelo versionado, sus métricas y el lote asociado. La API acepta solicitudes de hasta 4 MB y las funciones se configuran con una duración máxima de 300 segundos mediante Fluid Compute. [Límites de Vercel](https://vercel.com/docs/functions/limitations) · [Protección de despliegues](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation).

## Registro y primera cuenta administradora

Las personas pueden registrarse con su correo y confirmar su contraseña desde el inicio. Las cuentas nuevas tienen el rol de usuario y acceden a su propio historial. Para crear la primera cuenta administradora, configura `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_NAME` y `ADMIN_PASSWORD` en tu entorno local o en un archivo `.env` excluido de Git. Usa una contraseña de al menos 15 caracteres y ejecuta:

```powershell
pnpm run admin:create
```

Retira `ADMIN_PASSWORD` de tu entorno al terminar. Las cuentas existentes conservan el rol de usuario durante la actualización. El primer inicio de sesión válido actualiza sus hashes bcrypt a scrypt. El historial anterior se vincula a las cuentas existentes por correo una sola vez, durante la migración. Los registros sin cuenta asociada quedan visibles para administradores.

El administrador confirma su contraseña al cambiar una cuenta. Suspender o desactivar impide iniciar sesión y revoca las sesiones existentes. Eliminar retira las credenciales y conserva el historial de predicciones para auditoría. El formulario confirma que las dos contraseñas coinciden. El registro actual carece de comprobación de titularidad del correo y de segundo factor.

Usa un `JWT_SECRET` aleatorio de al menos 32 bytes para la comunicación con la función Python y el aislamiento de los límites por cuenta. Las sesiones se guardan en PostgreSQL y sus cookies usan `HttpOnly` y `SameSite=Strict`, con `Secure` en HTTPS. [Gestión de sesiones de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [Almacenamiento de contraseñas de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Ejecutar localmente

Con Node.js, pnpm y Python instalados:

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
python -m pip install -r requirements.txt
pnpm run dev
```

Edita `.env` con la conexión a Neon antes de ejecutar `pnpm run dev`. La aplicación se abre en [localhost:3000](http://localhost:3000).

## Ejecutar con Docker

Configura `.env` y ejecuta `docker compose up --build`. [Dockerfile](Dockerfile) compila la web y el backend, y entrena el modelo base durante la creación de la imagen. Compose conserva los datasets y modelos en volúmenes locales.
