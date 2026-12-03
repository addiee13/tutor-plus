import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { confirmDemoBooking } from "../../src/domains/bookings/service";

vi.mock("server-only", () => ({}));

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const TUTOR_USER_ID = "33333333-3333-4333-8333-333333333333";
const TUTOR_PROFILE_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_USER_ID = "55555555-5555-4555-8555-555555555555";
const PAYMENT_ID = "66666666-6666-4666-8666-666666666666";

type FixtureOptions = {
  actorId?: string;
  roles?: string[];
  bookingStatus?: string;
  bookingMode?: "virtual" | "in_person";
  bookingExists?: boolean;
  existingMeetingUrl?: string | null;
};

function createUserClientMock({ actorId = STUDENT_ID, roles = ["student"] }: FixtureOptions = {}) {
  const from = vi.fn((table: string) => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: { id: actorId, status: "active", adult_attested: true, display_name: "Demo User", timezone: "UTC" },
      error: null,
    }),
    then: (resolve: (value: unknown) => void) => {
      if (table === "user_roles") {
        return resolve({ data: roles.map((role) => ({ role })), error: null });
      }
      if (table === "tutor_profiles") {
        return resolve({
          data: actorId === TUTOR_USER_ID ? [{ id: TUTOR_PROFILE_ID, public_display_name: "Daniel Brooks" }] : [],
          error: null,
        });
      }
      return resolve({ data: null, error: null });
    },
  }));

  const rpc = vi.fn().mockResolvedValue({ data: new Date().toISOString(), error: null });

  const client = {
    from,
    rpc,
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: {
          user: {
            id: actorId,
            email_confirmed_at: new Date().toISOString(),
            user_metadata: {},
          },
        },
        error: null,
      }),
    },
  };

  return client as unknown as SupabaseClient;
}

function createServiceClientMock({
  bookingStatus = "payment_pending",
  bookingMode = "virtual",
  bookingExists = true,
  existingMeetingUrl = null,
}: FixtureOptions = {}) {
  let currentStatus = bookingStatus;
  const upsertMock = vi.fn().mockResolvedValue({ error: null });

  const rpc = vi.fn(async (fn: string) => {
    if (fn === "prepare_booking_payment") {
      return { data: PAYMENT_ID, error: null };
    }
    if (fn === "apply_verified_payment_event") {
      currentStatus = "confirmed";
      return { data: true, error: null };
    }
    return { data: null, error: { message: `unexpected rpc ${fn}` } };
  });

  const from = vi.fn((table: string) => {
    if (table === "bookings") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockImplementation(async () => ({
          data: bookingExists
            ? {
                id: BOOKING_ID,
                student_id: STUDENT_ID,
                tutor_id: TUTOR_PROFILE_ID,
                subject_id: "77777777-7777-4777-8777-777777777777",
                starts_at: "2027-01-10T15:00:00.000Z",
                ends_at: "2027-01-10T16:00:00.000Z",
                mode: bookingMode,
                price_minor: 4500,
                platform_fee_minor: 450,
                currency: "USD",
                status: currentStatus,
                hold_expires_at: "2027-01-10T14:00:00.000Z",
                cancellation_reason: null,
              }
            : null,
          error: null,
        })),
      };
    }

    if (table === "booking_private_details") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: existingMeetingUrl ? { booking_id: BOOKING_ID, meeting_url: existingMeetingUrl } : null,
          error: null,
        }),
        upsert: upsertMock,
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });

  return {
    client: { from, rpc } as unknown as SupabaseClient,
    rpc,
    upsertMock,
  };
}

describe("confirmDemoBooking", () => {
  const originalFlag = process.env.ENABLE_DEMO_BOOKING_CONFIRM;

  beforeEach(() => {
    process.env.ENABLE_DEMO_BOOKING_CONFIRM = "true";
  });

  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.ENABLE_DEMO_BOOKING_CONFIRM;
    } else {
      process.env.ENABLE_DEMO_BOOKING_CONFIRM = originalFlag;
    }
  });

  it("rejects when ENABLE_DEMO_BOOKING_CONFIRM is not 'true'", async () => {
    delete process.env.ENABLE_DEMO_BOOKING_CONFIRM;
    const userClient = createUserClientMock();
    const service = createServiceClientMock();

    await expect(confirmDemoBooking(userClient, BOOKING_ID, service.client)).rejects.toThrow("not available");

    process.env.ENABLE_DEMO_BOOKING_CONFIRM = "false";
    await expect(confirmDemoBooking(userClient, BOOKING_ID, service.client)).rejects.toThrow("not available");
    expect(service.rpc).not.toHaveBeenCalled();
  });

  it("rejects when the booking does not exist", async () => {
    const userClient = createUserClientMock();
    const service = createServiceClientMock({ bookingExists: false });

    await expect(confirmDemoBooking(userClient, BOOKING_ID, service.client)).rejects.toThrow("not available");
    expect(service.rpc).not.toHaveBeenCalled();
  });

  it("rejects when the acting user is neither the student nor the tutor", async () => {
    const userClient = createUserClientMock({ actorId: OTHER_USER_ID, roles: ["student"] });
    const service = createServiceClientMock();

    await expect(confirmDemoBooking(userClient, BOOKING_ID, service.client)).rejects.toThrow("not available");
    expect(service.rpc).not.toHaveBeenCalled();
  });

  it("rejects when the booking is not in payment_pending status", async () => {
    const userClient = createUserClientMock();
    const service = createServiceClientMock({ bookingStatus: "confirmed" });

    await expect(confirmDemoBooking(userClient, BOOKING_ID, service.client)).rejects.toMatchObject({
      name: "InputError",
      fields: { booking: "Only pending reservations can be confirmed." },
    });
    expect(service.rpc).not.toHaveBeenCalled();
  });

  it("confirms a virtual payment_pending booking for the student and seeds a demo meeting_url", async () => {
    const userClient = createUserClientMock({ actorId: STUDENT_ID, roles: ["student"] });
    const service = createServiceClientMock({ bookingMode: "virtual", existingMeetingUrl: null });

    const confirmed = await confirmDemoBooking(userClient, BOOKING_ID, service.client);

    expect(confirmed.status).toBe("confirmed");
    expect(service.rpc).toHaveBeenNthCalledWith(1, "prepare_booking_payment", {
      booking: BOOKING_ID,
      request_key: `demo-confirm-pay-${BOOKING_ID}`,
    });
    expect(service.rpc).toHaveBeenNthCalledWith(
      2,
      "apply_verified_payment_event",
      expect.objectContaining({
        payment: PAYMENT_ID,
        event_id: `demo-confirm-evt-${BOOKING_ID}`,
        requested_state: "paid",
        provider_payment_id: `demo-confirm-${BOOKING_ID}`,
      }),
    );
    expect(service.upsertMock).toHaveBeenCalledWith(
      {
        booking_id: BOOKING_ID,
        meeting_url: `https://meet.tutorplus.local/demo-${BOOKING_ID.slice(0, 8)}`,
      },
      { onConflict: "booking_id" },
    );
  });

  it("confirms a booking for the booking's tutor and preserves an existing meeting_url", async () => {
    const userClient = createUserClientMock({ actorId: TUTOR_USER_ID, roles: ["tutor"] });
    const service = createServiceClientMock({
      bookingMode: "virtual",
      existingMeetingUrl: "https://meet.example.com/existing",
    });

    const confirmed = await confirmDemoBooking(userClient, BOOKING_ID, service.client);

    expect(confirmed.status).toBe("confirmed");
    expect(service.upsertMock).not.toHaveBeenCalled();
  });

  it("does not upsert meeting_url for an in_person booking", async () => {
    const userClient = createUserClientMock({ actorId: STUDENT_ID, roles: ["student"] });
    const service = createServiceClientMock({ bookingMode: "in_person" });

    const confirmed = await confirmDemoBooking(userClient, BOOKING_ID, service.client);

    expect(confirmed.status).toBe("confirmed");
    expect(service.upsertMock).not.toHaveBeenCalled();
  });
});
