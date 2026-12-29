import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/lib/useLanguage";
import { formatDisplayDate, getLocale, parseDateValue, toISODate } from "@/lib/dateFormat";
import { cn } from "@/lib/utils";

/**
 * Localised date field with direct month/year selection.
 * Keeps the existing DateInput event contract: onChange receives
 * { target: { value: "yyyy-mm-dd", name } }.
 */
const DateInput = React.forwardRef(
  ({ className, value, onChange, disabled, min, max, placeholder, name, ...rest }, ref) => {
    const { lang, isRTL, t } = useLanguage();
    const [open, setOpen] = React.useState(false);
    const selected = parseDateValue(value) || undefined;
    const [visibleMonth, setVisibleMonth] = React.useState(() => selected || new Date());

    React.useEffect(() => {
      if (value) {
        const next = parseDateValue(value);
        if (next) setVisibleMonth(next);
      }
    }, [value]);

    const minDate = parseDateValue(min);
    const maxDate = parseDateValue(max);
    const limits = [
      minDate && { before: minDate },
      maxDate && { after: maxDate },
    ].filter(Boolean);

    const monthName = new Intl.DateTimeFormat(getLocale(lang), { month: "long" });
    const months = Array.from({ length: 12 }, (_, month) => ({
      value: String(month),
      label: monthName.format(new Date(2026, month, 1, 12)),
    }));
    const currentYear = new Date().getFullYear();
    const selectedYear = visibleMonth.getFullYear();
    // Keep future years available for appointment and report date fields.
    // Birth-date callers pass max=today, which naturally limits their range.
    const firstYear = Math.min(minDate?.getFullYear() ?? currentYear - 120, selectedYear);
    const lastYear = Math.max(maxDate?.getFullYear() ?? currentYear + 10, selectedYear);
    const years = Array.from(
      { length: lastYear - firstYear + 1 },
      (_, index) => lastYear - index
    );

    const updateMonth = (year, month) => {
      setVisibleMonth(new Date(Number(year), Number(month), 1, 12));
    };

    const pick = (date) => {
      if (!date) return;
      onChange?.({ target: { value: toISODate(date), name } });
      setOpen(false);
    };

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-11 min-w-0 w-full items-center justify-between gap-2 rounded-xl border border-input bg-transparent px-3 py-1 text-start text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
              className
            )}
            {...rest}
          >
            <span className={cn("bidi-iso", !selected && "text-muted-foreground")}>
              {selected ? formatDisplayDate(selected, lang) : (placeholder || t("select_date"))}
            </span>
            <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3" align="start">
          <div className="grid grid-cols-2 gap-2 mb-2" dir={isRTL ? "rtl" : "ltr"}>
            <div className="min-w-0">
              <span className="sr-only">{t("date_picker_month")}</span>
              <Select
                value={String(visibleMonth.getMonth())}
                onValueChange={(month) => updateMonth(visibleMonth.getFullYear(), month)}
                disabled={disabled}
              >
                <SelectTrigger aria-label={t("date_picker_month")} className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map((month) => (
                    <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <span className="sr-only">{t("date_picker_year")}</span>
              <Select
                value={String(selectedYear)}
                onValueChange={(year) => updateMonth(year, visibleMonth.getMonth())}
                disabled={disabled}
              >
                <SelectTrigger aria-label={t("date_picker_year")} className="h-9 bidi-iso">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Calendar
            mode="single"
            selected={selected}
            month={visibleMonth}
            onMonthChange={setVisibleMonth}
            onSelect={pick}
            disabled={limits.length ? limits : undefined}
            classNames={{ caption: "hidden", nav: "hidden" }}
            initialFocus
          />
        </PopoverContent>
      </Popover>
    );
  }
);
DateInput.displayName = "DateInput";

export default DateInput;
