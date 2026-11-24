const pagination = (req, res, next) => {
  try {
    // Get page and limit from query parameters
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    // Validate page and limit
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100",
      });
    }

    // Calculate how many documents to skip
    const skip = (page - 1) * limit;

    // Attach pagination data to request
    req.pagination = {
      page,
      limit,
      skip,
    };

    next();
  } catch (error) {
    next(error);
  }
};


export default pagination