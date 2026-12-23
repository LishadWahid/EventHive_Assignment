import app from "./app";
import { config } from "./config";
import { initDb, pool } from "./Db";

const main = async (): Promise<void> => {
  try {
    await initDb();
    console.log("Database connected successfully");
    app.listen(config.port, () => {
      console.log(`EventHive API is running on port ${config.port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    await pool.end();
    process.exit(1);
  }
};

void main();
