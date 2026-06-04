# Usa una imagen base oficial con Node.js y Python preinstalados
FROM nikolaik/python-nodejs:python3.11-nodejs22-slim

# Directorio de trabajo en el contenedor
WORKDIR /app

# Copiar archivos de dependencias de Node.js
COPY package.json pnpm-lock.yaml* ./

# Instalar dependencias de Node.js (incluyendo devDependencies para poder usar esbuild en la compilación)
RUN pnpm install --frozen-lockfile --ignore-scripts

# Instalar dependencias de Python requeridas para el modelo de ML
RUN pip install --no-cache-dir numpy pandas scikit-learn joblib

# Copiar todo el resto del código del proyecto
COPY . .

# Compilar y construir la aplicación (Vite frontend y Express backend)
RUN pnpm run build

# Exponer el puerto en el que corre Express
EXPOSE 3000

# Variable de entorno para modo producción
ENV NODE_ENV=production

# Arrancar el servidor Express en producción
CMD ["node", "dist/server.cjs"]
