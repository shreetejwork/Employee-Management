export const errorHandler = (err, req, res, _next) => {
  console.error(err);

  const isProduction = process.env.NODE_ENV === "production";
  let statusCode = err.statusCode || 500;

  if (err.message === "Not allowed by CORS") {
    statusCode = 403;
  }

  let message = err.message || "Internal Server Error";

  if (isProduction && statusCode >= 500) {
    message = "Internal Server Error";
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};
