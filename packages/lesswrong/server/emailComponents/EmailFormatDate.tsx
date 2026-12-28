import React from 'react';
import { formatDate } from '@/lib/utils/dates';

/// A date, formatted for an email. Unlike FormatDate (which is used on regular
/// pages), this doesn't have a tooltip (because that won't work in emails),
/// and also, it never uses relative dates (because they would be relative to
/// when the email was sent, which may be far from when the email is read.)
export const EmailFormatDate = ({date, format}: {
  date: Date,
  format?: string
}) => {
  return <span>{formatDate(date, format ?? 'LLL z', 'UTC').trim()}</span>
}

