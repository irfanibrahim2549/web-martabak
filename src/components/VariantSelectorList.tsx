"use client";

import React from "react";
import { Check } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { SelectedVariantOption, VariantGroup, VariantOption } from "@/types";

interface VariantSelectorListProps {
  groups: VariantGroup[];
  selectedMap: Record<string, string[]>;
  onToggleOption: (group: VariantGroup, option: VariantOption) => void;
  missingGroupIds?: string[];
}

export function buildSelectedVariantList(
  groups: VariantGroup[],
  selectedMap: Record<string, string[]>
): SelectedVariantOption[] {
  const list: SelectedVariantOption[] = [];
  for (const group of groups) {
    const chosenIds = selectedMap[group.id] || [];
    for (const opt of group.options) {
      if (opt.is_available && chosenIds.includes(opt.id)) {
        list.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          optionName: opt.name,
          priceDelta: opt.price_delta,
        });
      }
    }
  }
  return list;
}

export function getInitialVariantSelection(
  groups: VariantGroup[]
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const group of groups) {
    if (group.is_required && group.selection_type === "single") {
      const firstAvail = group.options.find((o) => o.is_available);
      if (firstAvail) {
        map[group.id] = [firstAvail.id];
        continue;
      }
    }
    map[group.id] = [];
  }
  return map;
}

export function validateRequiredVariants(
  groups: VariantGroup[],
  selectedMap: Record<string, string[]>
): string[] {
  const missing: string[] = [];
  for (const group of groups) {
    if (!group.is_required) continue;
    const availOptions = group.options.filter((o) => o.is_available);
    if (availOptions.length === 0) continue;
    const chosen = (selectedMap[group.id] || []).filter((id) =>
      availOptions.some((o) => o.id === id)
    );
    if (chosen.length === 0) {
      missing.push(group.id);
    }
  }
  return missing;
}

export function toggleVariantOptionInMap(
  prev: Record<string, string[]>,
  group: VariantGroup,
  option: VariantOption
): Record<string, string[]> {
  if (!option.is_available) return prev;
  const current = prev[group.id] || [];

  if (group.selection_type === "single") {
    const already = current.includes(option.id);
    if (already && !group.is_required) {
      return { ...prev, [group.id]: [] };
    }
    return { ...prev, [group.id]: [option.id] };
  }

  // Multiple selection
  if (current.includes(option.id)) {
    return {
      ...prev,
      [group.id]: current.filter((id) => id !== option.id),
    };
  }
  if (group.max_select && current.length >= group.max_select) {
    return prev;
  }
  return {
    ...prev,
    [group.id]: [...current, option.id],
  };
}

export function VariantSelectorList({
  groups,
  selectedMap,
  onToggleOption,
  missingGroupIds = [],
}: VariantSelectorListProps) {
  if (!groups || groups.length === 0) return null;

  return (
    <div className="flex flex-col gap-[14px]">
      {groups.map((group) => {
        const chosen = selectedMap[group.id] || [];
        const isMissing = missingGroupIds.includes(group.id);
        const isSingle = group.selection_type === "single";

        return (
          <div
            key={group.id}
            className={`rounded-[16px] border p-[12px] transition-colors ${
              isMissing
                ? "border-[#dc2626] bg-[#fef2f2]/40"
                : "border-[#e5ece8] bg-[#f9fbfa]"
            }`}
          >
            <div className="flex items-center justify-between gap-[8px] mb-[10px]">
              <div className="flex flex-col">
                <span className="font-bold text-[13px] leading-[18px] text-[#1a2420]">
                  {group.name}
                </span>
                <span className="text-[11px] text-[#6b7b73]">
                  {isSingle
                    ? "Pilih 1"
                    : group.max_select
                      ? `Pilih maks. ${group.max_select}`
                      : "Boleh pilih lebih dari 1"}
                </span>
              </div>

              {group.is_required ? (
                <span
                  className={`text-[10px] font-bold px-[8px] py-[3px] rounded-full ${
                    isMissing
                      ? "bg-[#fee2e2] text-[#dc2626]"
                      : "bg-[#e6f4ed] text-[#004e2f]"
                  }`}
                >
                  Wajib
                </span>
              ) : (
                <span className="text-[10px] font-semibold px-[8px] py-[3px] rounded-full bg-[#eef2ef] text-[#6b7b73]">
                  Opsional
                </span>
              )}
            </div>

            <div className="flex flex-col divide-y divide-[#e9efec]">
              {group.options.map((opt) => {
                const isSelected = chosen.includes(opt.id);
                const disabledByMax =
                  !isSingle &&
                  !isSelected &&
                  Boolean(group.max_select) &&
                  chosen.length >= (group.max_select || 99);
                const isDisabled = !opt.is_available || disabledByMax;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onToggleOption(group, opt)}
                    className={`w-full py-[9px] flex items-center justify-between gap-[10px] text-left transition-opacity ${
                      isDisabled
                        ? "opacity-45 cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-[10px] min-w-0">
                      <span
                        className={`w-[18px] h-[18px] shrink-0 flex items-center justify-center border transition-colors ${
                          isSingle ? "rounded-full" : "rounded-[6px]"
                        } ${
                          isSelected
                            ? "bg-[#004e2f] border-[#004e2f] text-white"
                            : "bg-white border-[#cbd5d0]"
                        }`}
                      >
                        {isSelected && <Check className="w-[12px] h-[12px] stroke-[3]" />}
                      </span>
                      <span
                        className={`text-[13px] truncate ${
                          isSelected
                            ? "font-semibold text-[#004e2f]"
                            : "font-medium text-[#1a2420]"
                        }`}
                      >
                        {opt.name}
                        {!opt.is_available && " (Habis)"}
                      </span>
                    </div>

                    <span
                      className={`text-[12px] shrink-0 ${
                        opt.price_delta > 0
                          ? "font-semibold text-[#004e2f]"
                          : "font-medium text-[#94a39c]"
                      }`}
                    >
                      {opt.price_delta > 0
                        ? `+${formatRupiah(opt.price_delta)}`
                        : "Gratis"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
