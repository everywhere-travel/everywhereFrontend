# ========================================================
# Etapa 1: Compilación de la aplicación Angular (Multi-stage)
# ========================================================
FROM node:20-alpine AS build
WORKDIR /app

# Copiamos archivos de dependencias desde la subcarpeta
COPY everywhere-frontend/package*.json ./

# Instalación limpia y reproducible de dependencias
RUN npm ci --legacy-peer-deps

# Copiamos el código fuente de Angular
COPY everywhere-frontend/ ./

# Compilación de producción
RUN npm run build

# ========================================================
# Etapa 2: Servidor web de producción Nginx Alpine (Green Software)
# ========================================================
FROM nginx:alpine

# Configuración personalizada de Nginx para Angular SPA (manejo de rutas HTML5)
COPY everywhere-frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copiamos los archivos compilados generados en la etapa build
COPY --from=build /app/dist/everywhere-frontend/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
