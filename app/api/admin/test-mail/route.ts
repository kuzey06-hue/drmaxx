import { NextResponse } from "next/server";
import { getMailConfigStatus, sendMail } from "@/lib/mail";
import { readNotificationSettings } from "@/lib/notificationSettings";

export async function POST() {
  const config = getMailConfigStatus();
  if (!config.configured) {
    return NextResponse.json({ ok: false, error: "SMTP ayarları eksik.", config }, { status: 400 });
  }

  const settings = await readNotificationSettings();
  const recipients = settings.orderNotificationEmails?.length
    ? settings.orderNotificationEmails
    : [settings.notificationEmail];

  try {
    await sendMail({
      to: recipients,
      subject: "DR.MAXX test maili",
      text: "Sipariş mail ayarı çalışıyor.",
      html: "<p>Sipariş mail ayarı çalışıyor.</p>",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "SMTP gönderim hatası.",
        recipients,
        config,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, recipients, config });
}
