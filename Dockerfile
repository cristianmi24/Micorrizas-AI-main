# Usa una imagen base oficial con Node.js y Python preinstalados
FROM nikolaik/python-nodejs:python3.11-nodejs22-slim

# Directorio de trabajo en el contenedor
WORKDIR /app

# Copiar archivos de dependencias de Node.js
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Instalar dependencias de Node.js (incluyendo devDependencies para poder usar esbuild en la compilación)
RUN pnpm install --frozen-lockfile --ignore-scripts

# Instalar dependencias de Python requeridas para el modelo de ML
# (scikit-learn etc; el modelo .joblib se (re)entrena en build para garantizar compatibilidad de pickle con la versión instalada)
RUN pip install --no-cache-dir numpy scikit-learn joblib

# Copiar todo el resto del código del proyecto (incluye CSV dataset + hfma_predictor.py + modelos previos si no ignorados)
COPY . .

# Pre-entrenar el modelo RandomForest usando el dataset incluido.
# Esto asegura que el .joblib resultante sea 100% compatible con la scikit-learn del contenedor
# (evita errores de unpickling por cambios internos entre versiones sklearn 1.x).
# Se genera versión "docker" y se actualiza data/hfma_model.joblib para uso inmediato.
RUN python - <<'PYEOF'
import sys
sys.path.insert(0, "/app")
import hfma_predictor
print("[Docker build] Pre-training ML model for sklearn compatibility...")
modelo, ver, meta = hfma_predictor.entrenar(version="docker")
print(f"[Docker build] Model trained: version={ver}, samples={meta.get('dataset_samples')}")
PYEOF

# Compilar y construir la aplicación (Vite frontend y Express backend)
RUN pnpm run build

# Exponer el puerto en el que corre Express
EXPOSE 3000

# Variable de entorno para modo producción
ENV NODE_ENV=production

# Arrancar el servidor Express en producción
CMD ["node", "dist/server.cjs"]
