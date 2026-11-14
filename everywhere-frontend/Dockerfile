# ========================================================
# Etapa 1: Compilación de la aplicación Angular (Multi-stage)
# ========================================================
FROM node:20-alpine AS build
WORKDIR /app

# Copiamos descriptores de dependencias
COPY package*.json ./

# Instalación de paquetes
RUN npm ci --legacy-peer-deps

# Copiamos código fuente
COPY . .

# Compilación para producción
RUN npm run build

# ========================================================
# Etapa 2: Servidor web de producción Nginx Alpine (Green Software)
# ========================================================
FROM nginx:alpine

# Configuración personalizada de Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copiamos los archivos compilados
COPY --from=build /app/dist/everywhere-frontend/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
