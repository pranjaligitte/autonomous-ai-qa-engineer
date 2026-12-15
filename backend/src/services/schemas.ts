import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
  websiteUrl: z.string().trim().url('Website URL must be a valid URL'),
  description: z.string().trim().min(5, 'Website description is required').max(2000),
  expectedFunctionality: z
    .string()
    .trim()
    .min(5, 'Expected functionality is required')
    .max(4000),
  testingInstructions: z.string().trim().max(2000).optional().default(''),
  ownershipConfirmed: z
    .boolean()
    .refine((val) => val === true, {
      message: 'You must confirm that you own or are authorised to test this website.',
    }),
});

export const allowedActionEnum = z.enum([
  'navigate',
  'click',
  'fill',
  'select',
  'scroll',
  'assertVisible',
  'assertText',
  'assertUrl',
  'waitForElement',
]);

export const testStepSchema = z.object({
  action: allowedActionEnum,
  target: z.string().trim().min(1, 'Step target is required').max(400),
  value: z.string().max(1000).optional(),
  locatorHint: z.enum(['role', 'label', 'text', 'placeholder', 'testid', 'auto']).optional(),
});

export const prioritySchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);

export const generatedTestCaseSchema = z.object({
  id: z.string().trim().min(1).max(32),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(1000),
  pageUrl: z.string().trim().min(1).max(500),
  category: z.string().trim().min(2).max(100),
  priority: z
    .string()
    .transform((val) => val.trim().toUpperCase())
    .pipe(prioritySchema),
  steps: z.array(testStepSchema).min(1).max(25),
  expectedResult: z.string().trim().min(3).max(1000),
});

export const geminiTestGenerationResponseSchema = z.object({
  testCases: z.array(generatedTestCaseSchema).min(1).max(30),
});

export const createManualTestCaseSchema = z.object({
  externalId: z.string().trim().min(1).max(32).optional(),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(1000),
  pageUrl: z.string().trim().min(1).max(500),
  category: z.string().trim().min(2).max(100),
  priority: prioritySchema.default('MEDIUM'),
  steps: z.array(testStepSchema).min(1).max(25),
  expectedResult: z.string().trim().min(3).max(1000),
  approved: z.boolean().optional().default(true),
});

export const updateTestCaseSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(3).max(1000).optional(),
  pageUrl: z.string().trim().min(1).max(500).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  priority: prioritySchema.optional(),
  steps: z.array(testStepSchema).min(1).max(25).optional(),
  expectedResult: z.string().trim().min(3).max(1000).optional(),
  approved: z.boolean().optional(),
});

export const runTestsRequestSchema = z
  .object({
    testCaseIds: z.array(z.string().min(1)).optional(),
    onlyApproved: z.boolean().optional().default(true),
  })
  .optional()
  .default({});

export const geminiBugReportSchema = z.object({
  title: z.string().trim().min(5).max(200),
  description: z.string().trim().min(10).max(2000),
  severity: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'])),
  reproductionSteps: z.array(z.string().trim().min(1)).min(1).max(30),
  expectedBehaviour: z.string().trim().min(3).max(1000),
  actualBehaviour: z.string().trim().min(3).max(1000),
});

export type TestStepInput = z.infer<typeof testStepSchema>;
export type GeneratedTestCaseInput = z.infer<typeof generatedTestCaseSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
