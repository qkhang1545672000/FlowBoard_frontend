/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { addDays, startOfDay, endOfDay } from "date-fns";
import { Calendar as CalendarIcon, RotateCcw } from "lucide-react";
import { type DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TimePickerDropdown, type TimeValue12 } from "./TimePickerDropdown";

interface TaskDateRangePopoverProps {
  startDate?: string | null;
  dueDate?: string | null;
  /** Thời gian bắt đầu của cha (Workspace) - có thể có hoặc null */
  parentStartDate?: string | null;
  /** Thời gian kết thúc của cha (Workspace) - có thể có hoặc null */
  parentDueDate?: string | null;
  onUpdateDates: (startDate: string | null, dueDate: string | null) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const HOURS_12 = Array.from({ length: 12 }, (_, idx) =>
  String(idx === 0 ? 12 : idx).padStart(2, "0"),
);

const MINUTES_60 = Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, "0"));

export function TaskDateRangePopover({
  startDate,
  dueDate,
  parentStartDate,
  parentDueDate,
  onUpdateDates,
  isOpen: propIsOpen,
  onOpenChange: propOnOpenChange,
}: TaskDateRangePopoverProps) {
  const [stateIsOpen, setStateIsOpen] = useState(false);
  const isOpen = propIsOpen !== undefined ? propIsOpen : stateIsOpen;
  const setIsOpen = (val: boolean) => {
    setStateIsOpen(val);
    propOnOpenChange?.(val);
  };

  const parentStart = useMemo(
    () => (parentStartDate ? new Date(parentStartDate) : null),
    [parentStartDate],
  );
  const parentEnd = useMemo(
    () => (parentDueDate ? new Date(parentDueDate) : null),
    [parentDueDate],
  );

  // Kẹp mốc kết thúc hoặc mốc bất kỳ không vượt quá parentEnd (cho phép bắt đầu nhỏ hơn/bằng parentStart)
  const clampToUpperBound = (date: Date): Date => {
    const result = new Date(date);
    if (parentEnd && result.getTime() > parentEnd.getTime()) {
      return new Date(parentEnd);
    }
    return result;
  };

  // Kẹp phạm vi đầy đủ khi cần chuẩn hóa khoảng ngày
  const clampToParentBounds = (date: Date): Date => {
    let result = new Date(date);
    if (parentStart && result.getTime() < parentStart.getTime()) {
      result = new Date(parentStart);
    }
    if (parentEnd && result.getTime() > parentEnd.getTime()) {
      result = new Date(parentEnd);
    }
    return result;
  };

  const [showAdvancedTime, setShowAdvancedTime] = useState<boolean>(() => {
    if (!startDate && !dueDate) return false;
    const hasCustomStart = startDate
      ? new Date(startDate).getHours() !== 0 || new Date(startDate).getMinutes() !== 0
      : false;
    const hasCustomDue = dueDate
      ? new Date(dueDate).getHours() !== 23 || new Date(dueDate).getMinutes() !== 59
      : false;
    return hasCustomStart || hasCustomDue;
  });

  const getInitialRange = (): DateRange => {
    const rawFrom = startDate ? new Date(startDate) : new Date();
    const rawTo = dueDate ? new Date(dueDate) : addDays(rawFrom, 1);
    const from = clampToUpperBound(rawFrom);
    let to = clampToUpperBound(rawTo);
    if (to.getTime() < from.getTime()) {
      to = new Date(from);
    }
    return { from, to };
  };

  const [range, setRange] = useState<DateRange | undefined>(getInitialRange);

  const parseDateToTime12 = (dateObj: Date): TimeValue12 => {
    const h24 = dateObj.getHours();
    const m = dateObj.getMinutes();
    const periodVal = h24 >= 12 ? "PM" : "AM";
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return {
      hour: String(h12).padStart(2, "0"),
      minute: String(m).padStart(2, "0"),
      period: periodVal,
    };
  };

  const [startTimeObj, setStartTimeObj] = useState<TimeValue12>(() =>
    parseDateToTime12(getInitialRange().from!),
  );
  const [endTimeObj, setEndTimeObj] = useState<TimeValue12>(() =>
    parseDateToTime12(getInitialRange().to!),
  );

  useEffect(() => {
    const nextRange = getInitialRange();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRange(nextRange);
    if (nextRange.from) {
      setStartTimeObj(parseDateToTime12(nextRange.from));
    }
    if (nextRange.to) {
      setEndTimeObj(parseDateToTime12(nextRange.to));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, dueDate, parentStartDate, parentDueDate]);

  const convertTo24Hour = (hourStr: string, minuteStr: string, periodStr: string) => {
    let h = parseInt(hourStr, 10);
    const m = parseInt(minuteStr, 10);
    if (periodStr === "PM" && h < 12) h += 12;
    if (periodStr === "AM" && h === 12) h = 0;
    return { h, m };
  };

  const buildDateWithTime12 = (dayDate: Date, timeObj: TimeValue12): Date => {
    const { h, m } = convertTo24Hour(timeObj.hour, timeObj.minute, timeObj.period);
    const d = new Date(dayDate);
    d.setHours(h, m, 0, 0);
    return d;
  };

  // Cho phép bắt đầu nhỏ hơn hoặc bằng parentStart, chỉ chặn không vượt quá parentEnd / mốc kết thúc cùng ngày
  const normalizeStartTimeForDay = (
    dayDate: Date,
    timeObj: TimeValue12,
    currentEnd: TimeValue12 = endTimeObj,
  ): TimeValue12 => {
    let candidate = buildDateWithTime12(dayDate, timeObj);
    candidate = clampToUpperBound(candidate);

    const endDay = range?.to ?? range?.from;
    if (endDay && startOfDay(dayDate).getTime() === startOfDay(endDay).getTime()) {
      const maxEnd = buildDateWithTime12(endDay, currentEnd);
      if (candidate.getTime() > maxEnd.getTime()) {
        candidate = new Date(maxEnd);
      }
    }

    return parseDateToTime12(candidate);
  };

  // Ép mốc kết thúc không lớn hơn parentEnd và không nhỏ hơn mốc bắt đầu cùng ngày
  const normalizeEndTimeForDay = (
    dayDate: Date,
    timeObj: TimeValue12,
    currentStart: TimeValue12 = startTimeObj,
  ): TimeValue12 => {
    let candidate = buildDateWithTime12(dayDate, timeObj);
    candidate = clampToUpperBound(candidate);

    if (
      range?.from &&
      startOfDay(dayDate).getTime() === startOfDay(range.from).getTime()
    ) {
      const minStart = buildDateWithTime12(range.from, currentStart);
      if (candidate.getTime() < minStart.getTime()) {
        candidate = new Date(minStart);
      }
    }

    return parseDateToTime12(candidate);
  };

  // Kiểm tra giờ/phút của "Bắt đầu": cho phép nhỏ hơn/bằng parentStart, chỉ khóa nếu vượt parentEnd hoặc vượt mốc hết hạn cùng ngày
  const isValidStartTime = (
    dayDate: Date | undefined,
    timeObj: TimeValue12,
    strictMinute = true,
  ): boolean => {
    if (!dayDate) return true;
    const { h, m } = convertTo24Hour(timeObj.hour, timeObj.minute, timeObj.period);
    const candidate = new Date(dayDate);
    candidate.setHours(h, strictMinute ? m : 0, 0, 0);

    if (parentEnd) {
      const parentMax = strictMinute
        ? parentEnd
        : new Date(
            parentEnd.getFullYear(),
            parentEnd.getMonth(),
            parentEnd.getDate(),
            parentEnd.getHours(),
            59,
            59,
            999,
          );
      if (candidate.getTime() > parentMax.getTime()) {
        return false;
      }
    }

    const endDay = range?.to ?? range?.from;
    if (endDay && startOfDay(dayDate).getTime() === startOfDay(endDay).getTime()) {
      const currentEnd = buildDateWithTime12(endDay, endTimeObj);
      const maxEnd = strictMinute
        ? currentEnd
        : new Date(
            currentEnd.getFullYear(),
            currentEnd.getMonth(),
            currentEnd.getDate(),
            currentEnd.getHours(),
            59,
            59,
            999,
          );
      if (candidate.getTime() > maxEnd.getTime()) {
        return false;
      }
    }

    return true;
  };

  // Kiểm tra giờ/phút của "Hết hạn"
  const isValidEndTime = (
    dayDate: Date | undefined,
    timeObj: TimeValue12,
    strictMinute = true,
  ): boolean => {
    if (!dayDate) return true;
    const { h, m } = convertTo24Hour(timeObj.hour, timeObj.minute, timeObj.period);
    const candidate = new Date(dayDate);
    candidate.setHours(
      h,
      strictMinute ? m : 59,
      strictMinute ? 0 : 59,
      strictMinute ? 0 : 999,
    );

    if (parentEnd) {
      const parentMax = strictMinute
        ? parentEnd
        : new Date(
            parentEnd.getFullYear(),
            parentEnd.getMonth(),
            parentEnd.getDate(),
            parentEnd.getHours(),
            59,
            59,
            999,
          );
      if (candidate.getTime() > parentMax.getTime()) {
        return false;
      }
    }

    if (
      range?.from &&
      startOfDay(dayDate).getTime() === startOfDay(range.from).getTime()
    ) {
      const currentStart = buildDateWithTime12(range.from, startTimeObj);
      const minStart = strictMinute
        ? currentStart
        : new Date(
            currentStart.getFullYear(),
            currentStart.getMonth(),
            currentStart.getDate(),
            currentStart.getHours(),
            0,
            0,
            0,
          );
      if (candidate.getTime() < minStart.getTime()) {
        return false;
      }
    }

    return true;
  };

  const startDisabledHours = useMemo(() => {
    if (!range?.from) return [];
    return HOURS_12.filter(
      (hr) =>
        !isValidStartTime(
          range.from,
          { hour: hr, minute: startTimeObj.minute, period: startTimeObj.period },
          false,
        ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range?.from, range?.to, parentStart, parentEnd, endTimeObj, startTimeObj.period]);

  const startDisabledMinutes = useMemo(() => {
    if (!range?.from) return [];
    return MINUTES_60.filter(
      (mn) =>
        !isValidStartTime(
          range.from,
          { hour: startTimeObj.hour, minute: mn, period: startTimeObj.period },
          true,
        ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    range?.from,
    range?.to,
    parentStart,
    parentEnd,
    endTimeObj,
    startTimeObj.hour,
    startTimeObj.period,
  ]);

  const targetEndDay = range?.to ?? range?.from;

  const endDisabledHours = useMemo(() => {
    if (!targetEndDay) return [];
    return HOURS_12.filter(
      (hr) =>
        !isValidEndTime(
          targetEndDay,
          { hour: hr, minute: endTimeObj.minute, period: endTimeObj.period },
          false,
        ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targetEndDay,
    range?.from,
    parentStart,
    parentEnd,
    startTimeObj,
    endTimeObj.period,
  ]);

  const endDisabledMinutes = useMemo(() => {
    if (!targetEndDay) return [];
    return MINUTES_60.filter(
      (mn) =>
        !isValidEndTime(
          targetEndDay,
          { hour: endTimeObj.hour, minute: mn, period: endTimeObj.period },
          true,
        ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targetEndDay,
    range?.from,
    parentStart,
    parentEnd,
    startTimeObj,
    endTimeObj.hour,
    endTimeObj.period,
  ]);

  const triggerUpdate = (
    newRange: DateRange | undefined,
    startObj: TimeValue12,
    endObj: TimeValue12,
    isAdvanced: boolean,
  ) => {
    let finalStart: string | null = null;
    let finalEnd: string | null = null;

    if (newRange?.from) {
      const d = new Date(newRange.from);
      if (isAdvanced) {
        const { h, m } = convertTo24Hour(startObj.hour, startObj.minute, startObj.period);
        d.setHours(h, m, 0, 0);
      } else {
        d.setHours(0, 0, 0, 0);
      }
      finalStart = clampToUpperBound(d).toISOString();
    }

    const endRef = newRange?.to ?? newRange?.from;
    if (endRef) {
      const d = new Date(endRef);
      if (isAdvanced) {
        const { h, m } = convertTo24Hour(endObj.hour, endObj.minute, endObj.period);
        d.setHours(h, m, 0, 0);
      } else {
        d.setHours(23, 59, 59, 999);
      }
      let clampedEnd = clampToUpperBound(d);
      if (finalStart && clampedEnd.getTime() < new Date(finalStart).getTime()) {
        clampedEnd = new Date(finalStart);
      }
      finalEnd = clampedEnd.toISOString();
    }

    onUpdateDates(finalStart, finalEnd);
  };

  // Vô hiệu hóa các ngày trên Calendar không hợp lệ theo cha
  const disabledCalendarMatchers = useMemo(() => {
    const matchers: any[] = [];
    if (parentStart) {
      matchers.push({ before: startOfDay(parentStart) });
    }
    if (parentEnd) {
      matchers.push({ after: endOfDay(parentEnd) });
    }
    return matchers;
  }, [parentStart, parentEnd]);

  const handleSelectCalendar = (selectedRange: DateRange | undefined) => {
    if (!selectedRange) {
      setRange(undefined);
      triggerUpdate(undefined, startTimeObj, endTimeObj, showAdvancedTime);
      return;
    }

    const safeFrom = selectedRange.from
      ? clampToParentBounds(new Date(selectedRange.from))
      : undefined;
    let safeTo = selectedRange.to
      ? clampToParentBounds(new Date(selectedRange.to))
      : undefined;

    if (safeFrom && safeTo && safeTo.getTime() < safeFrom.getTime()) {
      safeTo = new Date(safeFrom);
    }

    const nextRange: DateRange = { from: safeFrom, to: safeTo };
    const nextStartTime = safeFrom
      ? normalizeStartTimeForDay(safeFrom, startTimeObj, endTimeObj)
      : startTimeObj;
    const nextEndTime = safeTo
      ? normalizeEndTimeForDay(safeTo, endTimeObj, nextStartTime)
      : endTimeObj;

    setRange(nextRange);
    setStartTimeObj(nextStartTime);
    setEndTimeObj(nextEndTime);
    triggerUpdate(nextRange, nextStartTime, nextEndTime, showAdvancedTime);
  };

  const handleToggleAdvanced = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setShowAdvancedTime(checked);
    triggerUpdate(range, startTimeObj, endTimeObj, checked);
  };

  const handleResetToDefault = () => {
    const rawFrom = new Date();
    const rawTo = addDays(new Date(), 1);
    const defaultFrom = clampToParentBounds(rawFrom);
    let defaultTo = clampToParentBounds(rawTo);
    if (defaultTo.getTime() < defaultFrom.getTime()) {
      defaultTo = new Date(defaultFrom);
    }

    const defStart: TimeValue12 = { hour: "08", minute: "00", period: "AM" };
    const defEnd: TimeValue12 = { hour: "05", minute: "00", period: "PM" };

    const safeDefStart = normalizeStartTimeForDay(defaultFrom, defStart, defEnd);
    const safeDefEnd = normalizeEndTimeForDay(defaultTo, defEnd, safeDefStart);

    setRange({ from: defaultFrom, to: defaultTo });
    setStartTimeObj(safeDefStart);
    setEndTimeObj(safeDefEnd);
    setShowAdvancedTime(false);

    triggerUpdate({ from: defaultFrom, to: defaultTo }, safeDefStart, safeDefEnd, false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        className="p-1 hover:bg-slate-700/80 text-slate-400 hover:text-slate-200 rounded-lg transition-colors flex items-center gap-1 text-[10px]"
        title="Cài đặt thời gian">
        <CalendarIcon className="w-3.5 h-3.5 text-indigo-400" />
      </PopoverTrigger>

      <PopoverContent
        className={`p-3 bg-slate-900 border border-slate-700 text-slate-100 shadow-xl rounded-xl z-[199999] transition-all duration-200 ${
          showAdvancedTime ? "w-[430px]" : "w-[300px]"
        }`}
        align="start"
        sideOffset={8}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}>
        {/* Thông báo giới hạn của cha nếu có */}
        {(parentStart || parentEnd) && (
          <div className="mb-2 px-2 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/70 text-[10px] text-slate-300 leading-relaxed">
            Phạm vi cho phép:{" "}
            <span className="font-medium text-indigo-300">
              {parentStart ? parentStart.toLocaleString("vi-VN") : "Không giới hạn"}
            </span>{" "}
            →{" "}
            <span className="font-medium text-indigo-300">
              {parentEnd ? parentEnd.toLocaleString("vi-VN") : "Không giới hạn"}
            </span>
          </div>
        )}

        {/* Bố cục chính */}
        <div className="flex gap-2 items-start">
          {/* Bảng lịch */}
          <div className="rounded-lg bg-slate-950/40 border border-slate-800/80 shrink-0 p-1">
            <Calendar
              mode="range"
              defaultMonth={range?.from}
              selected={range}
              disabled={disabledCalendarMatchers}
              onSelect={handleSelectCalendar}
              numberOfMonths={1}
              className="text-slate-100 scale-95 origin-top-left"
              classNames={{
                range_start:
                  "bg-indigo-600 text-white !rounded-l-xl !rounded-r-xl relative z-10",
                range_end:
                  "bg-indigo-600 text-white !rounded-l-xl !rounded-r-xl relative z-10",
                range_middle: "bg-slate-800/80 text-slate-200 rounded-none",
                selected:
                  "bg-indigo-600 text-white hover:bg-indigo-600 hover:text-white focus:bg-indigo-600 focus:text-white rounded-xl",
                day: "h-9 w-9 p-0 font-normal aria-selected:opacity-100 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none",
              }}
            />
          </div>

          {/* Ô chọn giờ nâng cao dạng cuộn */}
          {showAdvancedTime && (
            <div className="flex flex-col gap-2 flex-1 justify-center h-full pt-1">
              <div className="space-y-2 w-[121px] bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80 shadow-inner">
                <TimePickerDropdown
                  label="Bắt đầu"
                  timeState={startTimeObj}
                  disabledHours={startDisabledHours}
                  disabledMinutes={startDisabledMinutes}
                  isOptionDisabled={(key, option, draft) => {
                    const nextDraft: TimeValue12 = { ...draft, [key]: option };
                    return !isValidStartTime(range?.from, nextDraft, key === "minute");
                  }}
                  onChangeTime={(updated: TimeValue12) => {
                    if (!isValidStartTime(range?.from, updated, true)) {
                      const safeTime = range?.from
                        ? normalizeStartTimeForDay(range.from, updated, endTimeObj)
                        : startTimeObj;
                      setStartTimeObj(safeTime);
                      triggerUpdate(range, safeTime, endTimeObj, showAdvancedTime);
                      return;
                    }
                    setStartTimeObj(updated);
                    triggerUpdate(range, updated, endTimeObj, showAdvancedTime);
                  }}
                />
                <TimePickerDropdown
                  label="Hết hạn"
                  timeState={endTimeObj}
                  disabledHours={endDisabledHours}
                  disabledMinutes={endDisabledMinutes}
                  isOptionDisabled={(key, option, draft) => {
                    const nextDraft: TimeValue12 = { ...draft, [key]: option };
                    return !isValidEndTime(targetEndDay, nextDraft, key === "minute");
                  }}
                  onChangeTime={(updated: TimeValue12) => {
                    if (!isValidEndTime(targetEndDay, updated, true)) {
                      const safeTime = targetEndDay
                        ? normalizeEndTimeForDay(targetEndDay, updated, startTimeObj)
                        : endTimeObj;
                      setEndTimeObj(safeTime);
                      triggerUpdate(range, startTimeObj, safeTime, showAdvancedTime);
                      return;
                    }
                    setEndTimeObj(updated);
                    triggerUpdate(range, startTimeObj, updated, showAdvancedTime);
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Thanh Footer thu gọn */}
        <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-800 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-300 hover:text-slate-100 transition-colors">
            <input
              type="checkbox"
              checked={showAdvancedTime}
              onChange={handleToggleAdvanced}
              className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <span className="text-[11px] font-medium">Chọn giờ</span>
          </label>

          <button
            type="button"
            onClick={handleResetToDefault}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors flex items-center gap-1 border border-slate-700/50"
            title="Về mặc định">
            <RotateCcw className="w-3 h-3 text-indigo-400" />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
