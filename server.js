import app from "./src/app.js";
import connectDB from "./src/configs/mongodb.js";
import adminRoutes from "./src/routers/adminRoutes.js";
import authRoute from "./src/routers/authRoute.js";
import programmeRoutes from "./src/routers/programmeRoute.js";
import registrationRoutes from "./src/routers/registrationRoutes.js";

connectDB();

const PORT = process.env.PORT || 5000;

app.get("/", (req, res) => {
  res.json({ message: "Api is reachable" });
});

app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoute);
app.use("/api/programmes", programmeRoutes);
app.use("/api/registrations", registrationRoutes);

app.listen(PORT, () => {
  console.log(`App is running at port ${PORT}`);
});
