const errorMiddleware = (error, req, res, next) => {
  console.log(error);

  const statusCode = error.statusCode || 500;

  res
    .status(statusCode)
    .json({ message: error.message || "Internal server error" });

  next();
};

export default errorMiddleware;
