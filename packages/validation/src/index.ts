// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { z } from "zod";

const workEmailField = (msg: string) => z.string().trim().email(msg);

export const loginSchema = z.object({
  email: workEmailField("Enter a valid work email"),
  password: z.string().min(1, "Enter your password"),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required"),
  email: workEmailField("Valid work email is required"),
  companyName: z.string().trim().min(2, "Organization name is required"),
  jobTitle: z.string().optional(),
  password: z.string().min(10, "Password must be at least 10 characters"),
});

export const otpSchema = z.object({
  email: workEmailField("Enter your registered work email"),
  otpCode: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6-digit numeric verification code"),
});

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name"),
  workEmail: workEmailField("Enter a valid work email"),
  companyName: z.string().trim().min(2, "Enter your company name"),
  phone: z.string().optional(),
  topic: z.string().min(2, "Select an engineering topic"),
  message: z.string().trim().min(10, "Provide at least 10 characters describing your requirement"),
});

export const agentCreateSchema = z.object({
  name: z.string().min(2, "Agent name is required"),
  purpose: z.string().min(8, "Describe bounded operational purpose"),
  modelProvider: z.string().min(2),
  requireHumanApproval: z.boolean(),
  allowedTools: z.array(z.string()).min(1, "Select at least one allowlisted tool"),
  maxSpendPerRunUsd: z.coerce.number().min(0).max(500),
});

export const crmContactSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required"),
  email: workEmailField("Valid email required"),
  companyName: z.string().min(2, "Company required"),
  jobTitle: z.string().optional(),
  phone: z.string().optional(),
  marketingConsent: z.boolean(),
  consentSource: z.string().optional(),
});

export const crmDealSchema = z.object({
  title: z.string().min(3, "Deal title required"),
  companyName: z.string().min(2, "Company required"),
  stage: z.enum(["DISCOVERY", "ARCHITECTURE_REVIEW", "PROPOSAL", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"]),
  amountUsd: z.coerce.number().min(0),
  expectedCloseDate: z.string().optional(),
});

export const emailCampaignSchema = z.object({
  name: z.string().min(3, "Campaign name required"),
  subject: z.string().min(4, "Subject line required"),
  htmlBody: z.string().min(15, "Email HTML content required"),
  segmentId: z.string().optional(),
});
