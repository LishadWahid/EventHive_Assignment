import { pool } from "../../Db";
import { AppError } from "../../utils/AppError";

interface CreateEventInput {
  title: string; description: string; category: string; date: string;
  location: string; total_seats: number; price: number;
}
type UpdateEventInput = Partial<CreateEventInput>;

const create = async (input: CreateEventInput, organizerId: number) => {
  const result = await pool.query(
    `INSERT INTO events
      (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8) RETURNING *`,
    [input.title, input.description, input.category, input.date, input.location,
      input.total_seats, input.price, organizerId],
  );
  return result.rows[0];
};

const getAll = async (search?: string) => {
  if (search) {
    const result = await pool.query(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${search}%`],
    );
    return result.rows;
  }
  const result = await pool.query(`SELECT * FROM events ORDER BY created_at DESC`);
  return result.rows;
};

const getOne = async (id: number) => {
  const result = await pool.query(
    `SELECT e.*, json_build_object('id', u.id, 'name', u.name, 'email', u.email) AS organizer
     FROM events e JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
  );
  if (!result.rows[0]) throw new AppError(404, "Event not found");
  return result.rows[0];
};

const update = async (id: number, organizerId: number, role: "attendee" | "organizer", input: UpdateEventInput) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(`SELECT * FROM events WHERE id = $1 FOR UPDATE`, [id]);
    if (!existing.rows[0]) throw new AppError(404, "Event not found");
    if (role !== "organizer" || Number(existing.rows[0].organizer_id) !== organizerId) throw new AppError(403, "Forbidden");

    const values: unknown[] = [];
    const sets: string[] = [];
    const allowed = ["title", "description", "category", "date", "location", "price"] as const;
    for (const key of allowed) {
      const value = input[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${key} = $${values.length}`);
      }
    }

    if (input.total_seats !== undefined) {
      const soldResult = await client.query(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
        [id],
      );
      const sold = Number(soldResult.rows[0].sold);
      const available = input.total_seats - sold;
      if (available < 0) throw new AppError(400, "Total seats cannot be lower than tickets already sold");
      values.push(input.total_seats);
      sets.push(`total_seats = $${values.length}`);
      values.push(available);
      sets.push(`available_seats = $${values.length}`);
    }

    values.push(id);
    const updated = await client.query(
      `UPDATE events SET ${sets.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length} RETURNING *`,
      values,
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const remove = async (id: number, organizerId: number, role: "attendee" | "organizer") => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const event = await client.query(`SELECT * FROM events WHERE id = $1 FOR UPDATE`, [id]);
    if (!event.rows[0]) throw new AppError(404, "Event not found");
    if (role !== "organizer" || Number(event.rows[0].organizer_id) !== organizerId) throw new AppError(403, "Forbidden");

    const bookings = await client.query(
      `SELECT id FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
      [id],
    );
    if (bookings.rowCount) throw new AppError(400, "Event has confirmed bookings and cannot be deleted");

    await client.query(`DELETE FROM events WHERE id = $1`, [id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const eventService = { create, getAll, getOne, update, remove };
