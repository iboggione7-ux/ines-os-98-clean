import { Router, type IRouter } from "express";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { z } from "zod";

const router: IRouter = Router();

const ContactBody = z.object({
  name:    z.string().min(1).max(200),
  email:   z.string().email().max(200),
  message: z.string().min(1).max(5000),
});

router.post("/contact", async (req, res) => {
  const parsed = ContactBody.safeParse(req.body);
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
        from:    "Portfolio Contact <onboarding@resend.dev>",
        to:      ["iboggione7@gmail.com"],
        reply_to: email,
        subject: `New portfolio contact — ${name}`,
        text: `Name:\n${name}\n\nEmail:\n${email}\n\nMessage:\n${message}`,
        html: `
          <p><strong>Name:</strong><br>${name}</p>
          <p><strong>Email:</strong><br><a href="mailto:${email}">${email}</a></p>
          <p><strong>Message:</strong><br>${message.replace(/\n/g, "<br>")}</p>
        `,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("Resend error:", response.status, errBody);
      res.status(502).json({ error: "Email delivery failed" });
      return;
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Contact send error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
