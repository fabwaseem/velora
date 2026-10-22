"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const contactFormSchema = z.object({
  name: z.string().min(2, "Please tell us your name"),
  email: z.string().email("Please enter a valid email address"),
  topic: z.string().min(1, "Please choose a topic"),
  message: z
    .string()
    .min(10, "Please add a little more detail so we can help (at least 10 characters)"),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

const newTicketRef = () =>
  `SUP-${Math.floor(10000 + Math.random() * 90000)}`;

const TOPICS = ["Order", "Returns", "Sizing", "Other"] as const;

export function ContactForm() {
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { name: "", email: "", topic: "", message: "" },
  });
  const errors = form.formState.errors;

  function onSubmit(values: ContactFormValues) {
    void values;
    setTicketRef(newTicketRef());
    toast.success("Message sent — we will reply within one working day.");
  }

  if (ticketRef) {
    return (
      <div className="flex flex-col items-center border border-ink/10 bg-cream px-6 py-12 text-center">
        <CheckCircle2 className="size-10 text-bronze" />
        <h2 className="mt-4 font-display text-2xl text-ink">Message received</h2>
        <p className="mt-2 max-w-md text-sm text-clay">
          Thank you for writing in. Your reference is{" "}
          <span className="font-semibold text-ink">{ticketRef}</span> — please
          quote it if you follow up. We&rsquo;ll reply within one working day.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setTicketRef(null);
            form.reset();
          }}
          className="mt-6 rounded-none"
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="border border-ink/10 bg-cream p-6 sm:p-8"
    >
      <h2 className="font-display text-2xl text-ink">Send us a message</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="sup-name">Your name</Label>
          <Input
            id="sup-name"
            autoComplete="name"
            className="mt-2 h-11 rounded-none bg-ivory"
            {...form.register("name")}
          />
          {errors.name && (
            <p className="mt-1.5 text-xs text-oxblood">{errors.name.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="sup-email">Email address</Label>
          <Input
            id="sup-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="mt-2 h-11 rounded-none bg-ivory"
            {...form.register("email")}
          />
          {errors.email && (
            <p className="mt-1.5 text-xs text-oxblood">{errors.email.message}</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Label>Topic</Label>
          <Controller
            control={form.control}
            name="topic"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => field.onChange(v ?? "")}
              >
                <SelectTrigger className="mt-2 h-11 w-full rounded-none bg-ivory">
                  <SelectValue placeholder="What is this about?" />
                </SelectTrigger>
                <SelectContent>
                  {TOPICS.map((topic) => (
                    <SelectItem key={topic} value={topic}>
                      {topic}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.topic && (
            <p className="mt-1.5 text-xs text-oxblood">{errors.topic.message}</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="sup-message">Message</Label>
          <Textarea
            id="sup-message"
            rows={5}
            className="mt-2 rounded-none bg-ivory"
            placeholder="Tell us what happened, or what you are looking for…"
            {...form.register("message")}
          />
          {errors.message && (
            <p className="mt-1.5 text-xs text-oxblood">{errors.message.message}</p>
          )}
        </div>
      </div>
      <Button
        type="submit"
        className="mt-6 h-11 rounded-none bg-ink px-6 text-ivory hover:bg-ink-2"
      >
        <Send className="size-4" /> Send message
      </Button>
    </form>
  );
}
