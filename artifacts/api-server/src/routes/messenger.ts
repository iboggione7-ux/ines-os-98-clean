import { Router, type IRouter } from "express";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { z } from "zod";

const router: IRouter = Router();

const MessengerBody = z.object({
  name:    z.string().min(1).max(200),
  email:   z.string().email().max(200),
  message: z.string().min(1).max(5000),
});

router.post("/messenger", async (req, res) => {
  const parsed = MessengerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
    return;
  }

  const { name, email, message } = parsed.data;

  try {
    const connectors = new ReplitConnectors();
    const response = await connectors.proxy("resend", "/emails", {
      method: "POST",
      body: JSON.stringify({
        from:     "INÉS OS 98 Messenger <onboarding@resend.dev>",
        to:       ["iboggione7@gmail.com"],
        reply_to: email,
        subject:  `New INÉS OS 98 Messenger message — ${name}`,
        text:     `Name:\n${name}\n\nEmail:\n${email}\n\nMessage:\n${message}`,
        html: `
          <div style="font-family:sans-serif;max-width:480px">
            <h3 style="color:#6020A0">New Messenger message from INÉS OS 98</h3>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
            <p><strong>Message:</strong><br>${message.replace(/\n/g, "<br>")}</p>
            <hr style="border:none;border-top:1px solid #e0d0e8;margin:16px 0">
            <p style="color:#999;font-size:11px">Sent via INÉS OS 98 Messenger</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("Resend messenger error:", response.status, errBody);
      res.status(502).json({ error: "Email delivery failed" });
      return;
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Messenger send error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
