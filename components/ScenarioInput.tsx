"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import type { Location } from "@/src/data/mockData";
import type {
  DeliveryScenario,
  ScenarioInputMode,
} from "@/src/types/scenario";

import { parseScenarioCSV } from "@/src/lib/scenario/csvParser";
import { downloadCSVTemplate } from "@/src/lib/scenario/csvTemplate";
import { downloadScenarioCSV } from "@/src/lib/scenario/csvExporter";
import {
  MAX_SCENARIO_LOCATION_COUNT,
} from "@/src/lib/routing/providerSelection";

interface ScenarioInputProps {
  initialScenario: DeliveryScenario;
  demoScenario: DeliveryScenario;
  onApply: (scenario: DeliveryScenario) => void;
}

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[500px] items-center justify-center rounded-lg bg-slate-800 text-slate-400">
        Loading map...
      </div>
    ),
  }
);

export default function ScenarioInput({
  initialScenario,
  demoScenario,
  onApply,
}: ScenarioInputProps) {
  const [scenario, setScenario] = useState(initialScenario);
  const [mode, setMode] = useState<ScenarioInputMode>("import");

  const [importError, setImportError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  // Changing the key recenters the picker map on the loaded warehouse.
  const [mapKey, setMapKey] = useState(0);

  function addDelivery(lat: number, lng: number) {
    if (scenario.deliveries.length + 1 >= MAX_SCENARIO_LOCATION_COUNT) {
      setMapNotice(`A scenario can contain at most ${MAX_SCENARIO_LOCATION_COUNT} locations, including the warehouse.`);
      return;
    }

    setScenario((previous) => {
      const nextId =
        Math.max(
          0,
          ...previous.deliveries.map((delivery) => delivery.id)
        ) + 1;

      const newDelivery: Location = {
        id: nextId,
        name: `Delivery ${nextId}`,
        lat,
        lng,
      };

      return {
        ...previous,
        deliveries: [...previous.deliveries, newDelivery],
      };
    });
  }

  function removeDelivery(id: number) {
    setScenario((previous) => {
      const deliveries = previous.deliveries.filter(
        (delivery) => delivery.id !== id
      );

      return {
        ...previous,
        deliveries,
        courierCount: Math.min(
          previous.courierCount,
          Math.max(1, deliveries.length)
        ),
      };
    });
    setMapNotice(null);
  }

  function loadDemo() {
    setScenario(demoScenario);
    setImportError(null);
    setImportWarnings([]);
    setFileName(null);
    setMapNotice(null);
    setMapKey((current) => current + 1);
  }

  async function handleFileUpload(file: File) {
    setImportError(null);
    setImportWarnings([]);
    setFileName(file.name);

    try {
      const content = await file.text();

      const result = parseScenarioCSV(
        content,
        scenario.courierCount
      );

      setScenario(result.scenario);
      setImportWarnings(result.warnings);
      setMapNotice(null);
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : "Unable to import CSV file."
      );
    }
  }

  function validateScenario(): string | null {
    if (!scenario.warehouse.name.trim()) {
      return "Warehouse name is required.";
    }

    if (scenario.deliveries.length === 0) {
      return "Add at least one delivery location.";
    }

    if (scenario.deliveries.length + 1 > MAX_SCENARIO_LOCATION_COUNT) {
      return `A scenario can contain at most ${MAX_SCENARIO_LOCATION_COUNT} locations, including the warehouse.`;
    }

    if (
      !Number.isInteger(scenario.courierCount) ||
      scenario.courierCount < 1
    ) {
      return "Courier count must be a positive integer.";
    }

    if (scenario.courierCount > scenario.deliveries.length) {
      return "Courier count cannot exceed the number of deliveries.";
    }

    const locations = [
      scenario.warehouse,
      ...scenario.deliveries,
    ];

    for (const location of locations) {
      if (!location.name.trim()) {
        return "Every location must have a name.";
      }

      if (
        !Number.isFinite(location.lat) ||
        location.lat < -90 ||
        location.lat > 90
      ) {
        return `Invalid latitude for ${location.name}.`;
      }

      if (
        !Number.isFinite(location.lng) ||
        location.lng < -180 ||
        location.lng > 180
      ) {
        return `Invalid longitude for ${location.name}.`;
      }
    }

    return null;
  }

  function moveDelivery(id: number, lat: number, lng: number) {
    setScenario((previous) => ({
      ...previous,
      deliveries: previous.deliveries.map((delivery) =>
        delivery.id === id ? { ...delivery, lat, lng } : delivery
      ),
    }));
  }

  const validationError = validateScenario();

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            Scenario Configuration
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Import a CSV scenario or select delivery locations directly on the map.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDemo}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700"
        >
          Load Demo Scenario
        </button>
      </div>

      {/* Input modes */}
      <div className="mt-5 flex flex-wrap gap-2">
        {(
          [
            ["import", "Import CSV"],
            ["map", "Map"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              mode === value
                ? "bg-blue-600 text-white"
                : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* CSV mode */}
      {mode === "import" && (
        <div className="mt-4 rounded-lg border border-slate-700 bg-slate-800/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium">Import Scenario</h3>

              <p className="mt-1 text-sm text-slate-400">
                Upload a CSV file containing warehouse and delivery locations.
              </p>
            </div>

            <button
              type="button"
              onClick={downloadCSVTemplate}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-700"
            >
              Download CSV Template
            </button>
          </div>

          <label className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-200 transition hover:border-blue-500 hover:bg-slate-800">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5 text-blue-300">
              <path fillRule="evenodd" d="M3 14.25A2.75 2.75 0 0 0 5.75 17h8.5A2.75 2.75 0 0 0 17 14.25v-1a.75.75 0 0 0-1.5 0v1c0 .69-.56 1.25-1.25 1.25h-8.5c-.69 0-1.25-.56-1.25-1.25v-1a.75.75 0 0 0-1.5 0v1ZM9.25 3.81V11a.75.75 0 0 0 1.5 0V3.81l2.22 2.22a.75.75 0 1 0 1.06-1.06l-3.5-3.5a.75.75 0 0 0-1.06 0l-3.5 3.5a.75.75 0 1 0 1.06 1.06l2.22-2.22Z" clipRule="evenodd" />
            </svg>
            <span>Select CSV file</span>

            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  void handleFileUpload(file);
                }

                event.target.value = "";
              }}
            />
          </label>

          {fileName && (
            <p className="mt-3 text-sm text-slate-400">
              Selected file: {fileName}
            </p>
          )}

          {importWarnings.map((warning, index) => (
            <p
              key={index}
              className="mt-2 text-sm text-amber-400"
            >
              {warning}
            </p>
          ))}

          {fileName && !importError && (
            <p className="mt-3 text-sm text-emerald-400">
              CSV loaded. Switch to Map to review the locations before applying.
            </p>
          )}
        </div>
      )}

      {/* Map mode */}
      {mode === "map" && (
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-4">
            <h3 className="font-medium">Select Delivery Locations</h3>

            <p className="mt-1 text-sm text-slate-400">
              Double-click the map to add a delivery location and drag a marker to move it.
              The warehouse is fixed and cannot be moved here.
            </p>

            <div className="mt-4 overflow-hidden rounded-lg">
              <LocationPickerMap
                key={mapKey}
                warehouse={scenario.warehouse}
                deliveries={scenario.deliveries}
                onAddDelivery={addDelivery}
                onMoveDelivery={moveDelivery}
                onRemoveDelivery={removeDelivery}
              />
            </div>

            {mapNotice && (
              <p role="status" className="mt-3 text-sm text-amber-400">
                {mapNotice}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-400">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-red-500" />
                Warehouse
              </span>

              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-blue-500" />
                Delivery locations
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-700 p-4">
            <h3 className="font-medium">
              Delivery Locations ({scenario.deliveries.length})
            </h3>

            {scenario.deliveries.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">
                No delivery locations yet. Double-click the map to add one.
              </p>
            ) : (
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                {scenario.deliveries.map((delivery, index) => (
                  <div
                    key={delivery.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/60 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-200">
                        {index + 1}. {delivery.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {delivery.lat.toFixed(5)}, {delivery.lng.toFixed(5)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeDelivery(delivery.id)}
                      className="shrink-0 text-sm text-red-400 hover:text-red-300"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <label className="mt-4 flex w-fit items-center gap-3 text-sm text-slate-400">
        Number of couriers
        <input
          type="number"
          min={1}
          max={Math.max(1, scenario.deliveries.length)}
          step={1}
          value={Number.isNaN(scenario.courierCount) ? "" : scenario.courierCount}
          onChange={(event) => {
            const courierCount = event.target.valueAsNumber;
            setScenario((previous) => ({ ...previous, courierCount }));
          }}
          className="w-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        />
      </label>

      {/* Validation and Apply */}
      {importError && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {importError} The previously loaded scenario is unchanged.
        </p>
      )}

      {validationError && (
        <p className="mt-4 text-sm text-red-400">
          {validationError}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <p className="text-sm text-slate-400">
          {scenario.deliveries.length} deliveries + warehouse = {scenario.deliveries.length + 1} locations
        </p>

        <div className="flex w-full flex-wrap justify-end gap-3 sm:w-auto">
          <button
            type="button"
            disabled={!!validationError}
            onClick={() => downloadScenarioCSV(scenario)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Export Scenario CSV
          </button>

          <button
            type="button"
            disabled={!!validationError}
            onClick={() => onApply(scenario)}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Apply Scenario & Optimize
          </button>
        </div>
      </div>
    </section>
  );
}
