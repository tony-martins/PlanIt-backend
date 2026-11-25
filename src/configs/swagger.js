import swaggerJSDoc from "swagger-jsdoc";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const routersGlob = path
  .resolve(__dirname, "../routers/*.js")
  .replace(/\\/g, "/");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "PlanIt API Documentation",
      version: "1.0.0",
      description: "API documentation for PlanIt.",
    },
    servers: [
      {
        url: "http://localhost:5000",
        description: "Local development server",
      },
      {
        url: "https://planit-backend-076w.onrender.com/",
        description: "production server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        RegisterRequest: {
          type: "object",
          required: ["name", "email", "password", "phoneNo"],
          properties: {
            name: { type: "string", example: "Martins" },
            email: {
              type: "string",
              format: "email",
              example: "martins@gmail.com",
            },
            password: {
              type: "string",
              format: "password",
              example: "Martins123",
            },
            phoneNo: {
              type: "string",
              example: "08012345678",
            },
            accountType: {
              type: "string",
              enum: ["individual", "organization"],
              example: "individual",
            },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", format: "password" },
          },
        },
      },
    },
  },

  apis: [routersGlob],
};

const swaggerSpec = swaggerJSDoc(options);

export default swaggerSpec;
