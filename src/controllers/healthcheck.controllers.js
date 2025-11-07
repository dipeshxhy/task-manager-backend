import { ApiResponse } from "../utils/api-response.js";

export const healthCheck = async (req, res) => {
  try {
    res
      .status(200)
      .json(new ApiResponse(200, { message: "Service is up and running" }));
  } catch (error) {}
};
