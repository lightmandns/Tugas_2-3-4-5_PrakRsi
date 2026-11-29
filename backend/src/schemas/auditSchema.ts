import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const INTEGER_REGEX = /^-?\d+$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const strictIntegerString = (fieldLabel: string) =>
  z
    .string()
    .trim()
    .refine((val) => INTEGER_REGEX.test(val), {
      message: `${fieldLabel} harus berupa bilangan bulat`,
    })
    .transform((val) => Number(val));

const optionalPositiveInt = (fieldLabel: string) =>
  z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    strictIntegerString(fieldLabel)
      .refine((n) => Number.isSafeInteger(n) && n >= 1, {
        message: `${fieldLabel} harus berupa bilangan bulat positif`,
      })
      .optional()
  );

const optionalCalendarDate = (fieldLabel: string) =>
  z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z
      .string()
      .trim()
      .refine((val) => isValidCalendarDate(val), {
        message: `${fieldLabel} harus berformat YYYY-MM-DD dan merupakan tanggal kalender yang valid`,
      })
      .optional()
  );

const optionalExactString = (fieldLabel: string) =>
  z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z
      .string()
      .trim()
      .min(1, `${fieldLabel} tidak boleh kosong`)
      .max(50, `${fieldLabel} maksimal 50 karakter`)
      .optional()
  );

export const listAuditLogsSchema = z.object({
  query: z
    .object({
      page: z.preprocess(
        (val) => (val === '' || val === undefined ? '1' : val),
        strictIntegerString('page').refine((n) => Number.isSafeInteger(n) && n >= 1, {
          message: 'page minimal 1',
        })
      ),
      pageSize: z.preprocess(
        (val) => (val === '' || val === undefined ? '20' : val),
        strictIntegerString('pageSize').refine(
          (n) => Number.isSafeInteger(n) && n >= 1 && n <= 100,
          {
            message: 'pageSize harus antara 1 sampai 100',
          }
        )
      ),
      action: optionalExactString('action'),
      targetTable: optionalExactString('targetTable'),
      targetId: optionalPositiveInt('targetId'),
      userId: optionalPositiveInt('userId'),
      from: optionalCalendarDate('from'),
      to: optionalCalendarDate('to'),
    })
    .strict()
    .superRefine((data, ctx) => {
      if (data.from && data.to && data.from > data.to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['from'],
          message: 'Tanggal from tidak boleh lebih besar dari to',
        });
      }
    }),
});

export const getAuditLogByIdSchema = z.object({
  params: z.object({
    id: strictIntegerString('id').refine((n) => Number.isSafeInteger(n) && n >= 1, {
      message: 'id harus berupa bilangan bulat positif',
    }),
  }),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsSchema>['query'];
export type GetAuditLogByIdParams = z.infer<typeof getAuditLogByIdSchema>['params'];
