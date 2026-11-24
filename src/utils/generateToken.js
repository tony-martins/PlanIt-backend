import jwt from "jsonwebtoken";

export const generateToken = (userId, tokenVersion = 0) => {
  return jwt.sign({ userId, tokenVersion }, process.env.jwt_secret, {
    expiresIn: "5d",
  });
};
