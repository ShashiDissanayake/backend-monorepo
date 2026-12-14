import Type from "typebox";

export const CredentialsSchema = Type.Object(
  {
    email: Type.String({ format: "email", maxLength: 254 }),
    // maxLength stops someone sending a 10 MB "password" to burn CPU in argon2
    password: Type.String({ minLength: 8, maxLength: 128 }),
  },
  { additionalProperties: false }
);

// Never includes the password hash
export const UserSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  email: Type.String(),
});

export const TokenSchema = Type.Object({
  accessToken: Type.String(),
  tokenType: Type.Literal("Bearer"),
  expiresIn: Type.Integer({ description: "Seconds until the token expires" }),
});

// Marks a route as protected in Swagger (shows the lock icon)
export const bearerSecurity = [{ bearerAuth: [] }];