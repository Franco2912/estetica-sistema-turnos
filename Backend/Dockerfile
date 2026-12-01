# Usar una imagen oficial de Node.js ligera
FROM node:20-alpine

# Crear directorio de trabajo dentro del contenedor
WORKDIR /app

# Copiar los archivos de dependencias
COPY package*.json ./

# Instalar dependencias en el contenedor
RUN npm install

# Copiar el resto del código fuente del backend
COPY . .

# Exponer el puerto en el que corre el backend (ej. 4000)
EXPOSE 4000

# Comando para iniciar la aplicación en modo desarrollo (usando nodemon) o producción
CMD ["npm", "run", "dev"]