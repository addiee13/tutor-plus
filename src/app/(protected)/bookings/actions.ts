"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createUserClient } from "@/lib/supabase/server";
import { actionFailure } from "@/lib/action-state";
import { safeMessage } from "@/domains/shared/errors";
import { cancelBooking, confirmDemoBooking, listTutorSlots, requestBooking } from "@/domains/bookings/service";
import type { BookingActionState, SlotListResult } from "@/domains/bookings/types";
import { processNotificationOutboxJob } from "@/domains/platform/service";

/** Booking forms lead with the first field problem, since their fields sit far apart on the page. */
function bookingFailure(error: unknown): BookingActionState {
  const state = actionFailure(error);
  const firstFieldMessage = state.fields ? Object.values(state.fields)[0] : undefined;
  return { message: firstFieldMessage ?? state.message, fields: state.fields };
}

export async function requestBookingAction(_previous: BookingActionState, form: FormData): Promise<BookingActionState> {
  try {
    const booking = await requestBooking(await createUserClient(), form);
    after(async () => {
      try {
        await processNotificationOutboxJob(process.env.PLATFORM_JOB_SECRET, booking.id);
      } catch {
        // The reservation and outbox are already committed; the scheduled worker can retry delivery.
        console.warn("Booking notification dispatch deferred to the notification worker.");
      }
    });
    revalidatePath("/bookings");
    return {
      success: true,
      bookingId: booking.id,
      message: "Reservation saved. Check its status and hold below.",
    };
  } catch (error) {
    return bookingFailure(error);
  }
}

export async function cancelBookingAction(_previous: BookingActionState, form: FormData): Promise<BookingActionState> {
  try {
    const booking = await cancelBooking(await createUserClient(), form);
    revalidatePath("/bookings");
    return {
      success: true,
      bookingId: booking.id,
      message: "Cancellation saved.",
    };
  } catch (error) {
    return bookingFailure(error);
  }
}

export async function confirmDemoBookingAction(
  _previous: BookingActionState,
  form: FormData,
): Promise<BookingActionState> {
  try {
    const booking = await confirmDemoBooking(await createUserClient(), String(form.get("booking") ?? ""));
    revalidatePath("/bookings");
    revalidatePath(`/sessions/${booking.id}`);
    revalidatePath("/dashboard");
    return {
      success: true,
      bookingId: booking.id,
      message: "Demo booking confirmed.",
    };
  } catch (error) {
    return bookingFailure(error);
  }
}

export async function listTutorSlotsAction(tutor: string, duration: number): Promise<SlotListResult> {
  try {
    return await listTutorSlots(await createUserClient(), { tutor, duration });
  } catch (error) {
    return { message: safeMessage(error) };
  }
}

export async function rescheduleBookingAction(
  _previous: BookingActionState,
  form: FormData,
): Promise<BookingActionState> {
  try {
    const { rescheduleBooking } = await import("@/domains/marketplace/service");
    const mode = String(form.get("mode") ?? "");
    if (mode !== "virtual" && mode !== "in_person") return { message: "Choose a valid teaching mode." };
    const booking = await rescheduleBooking(await createUserClient(), {
      bookingId: String(form.get("bookingId") ?? ""),
      tutorId: String(form.get("tutorId") ?? ""),
      subjectId: String(form.get("subjectId") ?? ""),
      startsAt: String(form.get("starts_at") ?? ""),
      endsAt: String(form.get("ends_at") ?? ""),
      mode,
      requestKey: String(form.get("requestKey") ?? ""),
      confirmedMove: form.has("confirmed_move"),
      reason: String(form.get("reason") ?? "") || undefined,
    });
    revalidatePath("/bookings");
    return {
      success: true,
      bookingId: booking.id,
      message:
        booking.status === "confirmed"
          ? "The confirmed session time was changed. The existing booking record was retained."
          : "Reservation moved to the new pending hold. The original reservation was replaced.",
    };
  } catch (error) {
    return bookingFailure(error);
  }
}

export async function saveBookingNotesAction(
  _previous: import("@/domains/shared/errors").ActionState,
  form: FormData,
): Promise<import("@/domains/shared/errors").ActionState> {
  try {
    const { saveBookingStudentNotes } = await import("@/domains/bookings/service");
    const text = (name: string) => String(form.get(name) ?? "").trim();
    await saveBookingStudentNotes(await createUserClient(), text("bookingId"), {
      learningGoal: text("learningGoal") || null,
      topics: text("topics")
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean),
      questions: text("questions") || null,
      privateNote: text("privateNote") || null,
      shareWithTutor: form.has("shareWithTutor"),
    });
    return {
      success: true,
      message: "Your booking notes and sharing choice were saved. Your private note stays visible only to you.",
    };
  } catch (error) {
    return actionFailure(
      error,
      Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string")) as Record<
        string,
        string
      >,
    );
  }
}
