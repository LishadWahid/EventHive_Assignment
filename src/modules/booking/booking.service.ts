import { pool } from "../../Db";
import { AppError } from "../../utils/AppError";

const create = async (attendeeId: number, eventId: number, tickets: number) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [eventId],
    );
    const event = eventResult.rows[0];
    if (!event) throw new AppError(404, "Event not found");
    if (Number(event.organizer_id) === attendeeId) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "This event has already passed");
    }
    if (Number(event.available_seats) < tickets) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      `UPDATE events SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2`,
      [tickets, eventId],
    );
    const booking = await client.query(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, ($4::numeric * ($3::integer)::numeric), 'confirmed') RETURNING *`,
      [eventId, attendeeId, tickets, event.price],
    );
    await client.query("COMMIT");
    return booking.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const getMine = async (attendeeId: number) => {
  const result = await pool.query(
    `SELECT b.id,
      json_build_object(
        'id', e.id, 'title', e.title, 'date', e.date, 'location', e.location
      ) AS event,
      b.tickets_booked, b.total_price, b.status, b.created_at
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [attendeeId],
  );
  return result.rows;
};

const cancel = async (bookingId: number, attendeeId: number) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `SELECT b.*, e.date AS event_date
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.id = $1 FOR UPDATE OF b`,
      [bookingId],
    );
    const booking = bookingResult.rows[0];
    if (!booking) throw new AppError(404, "Booking not found");
    if (Number(booking.attendee_id) !== attendeeId) throw new AppError(403, "Forbidden");
    if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");
    if (new Date(booking.event_date).getTime() <= Date.now()) {
      throw new AppError(400, "Booking cannot be cancelled after the event has started");
    }

    const updated = await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [bookingId],
    );
    await client.query(
      `UPDATE events SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id],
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

export const bookingService = { create, getMine, cancel };
