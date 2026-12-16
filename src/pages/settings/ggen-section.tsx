import { Fragment, type ReactNode } from "react";
import type { GGenDevice } from "@shiwano/ggen";
import { isJsonObject } from "../../core/merge-patch.js";
import { GGEN_BACKENDS, GGEN_TARGETS, type GGenTarget } from "../../core/types/config.js";
import {
  type Draft,
  type FieldKey,
  ggenIssues,
  type GGenRoutes,
  type TextKey,
} from "./config-draft.js";
import { Field, Row, Section, Select, Subsection } from "./form.js";
import type { CredentialEntry, GGenInfo } from "./types.js";
import { t } from "../shared/locale.js";

const m = t.settings.config.ggen;

export interface LayeredFields {
  shown: <K extends FieldKey>(key: K) => Draft[K];
  set: <K extends FieldKey>(key: K, value: Draft[K]) => void;
  layered: (key: FieldKey, node: ReactNode) => ReactNode;
}

function KeyState(props: { name: string; keys: CredentialEntry[] | null }) {
  if (props.keys === null) return null;
  const entry = props.keys.find((e) => e.key === props.name);
  const state = entry?.fromEnvironment ? "fromEnvironment" : entry?.isSet ? "set" : "unset";
  return (
    <div className="key-state">
      <code>{props.name}</code>
      <span className={state === "unset" ? "badge badge-muted" : "badge badge-ok"}>
        {m.keyState[state]}
      </span>
      <span className="field-note">{m.keyNote}</span>
    </div>
  );
}

function Routes(props: {
  routes: GGenRoutes;
  onChange: (routes: GGenRoutes) => void;
  models: string[] | null;
}) {
  const { routes } = props;
  const updateRow = (index: number, patch: Partial<GGenRoutes["rows"][number]>) =>
    props.onChange({
      ...routes,
      rows: routes.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });

  return (
    <div className="field">
      <span className="field-label">{m.fallback}</span>
      <div className="segments">
        {(["", ...GGEN_TARGETS] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={value === routes.fallback ? "segment segment-active" : "segment"}
            onClick={() => props.onChange({ ...routes, fallback: value })}
          >
            {value === "" ? m.auto : m.targets[value]}
          </button>
        ))}
      </div>
      {routes.fallback === "" && <span className="field-note">{m.autoRule}</span>}

      <span className="field-label">{m.perModel}</span>
      <span className="field-note">{m.perModelNote}</span>
      {routes.rows.map((row, index) => (
        // Positional key, as HeaderRows has it.
        <Row key={index}>
          <Field
            label={m.model}
            value={row.model}
            placeholder="minimax_h3"
            suggestions={props.models?.map((model) => ({ value: model }))}
            onChange={(v) => updateRow(index, { model: v })}
          />
          <Select
            label={m.target}
            value={row.target}
            options={[
              { value: "", label: m.chooseTarget },
              ...GGEN_TARGETS.map((target) => ({ value: target, label: m.targets[target] })),
            ]}
            onChange={(v) => updateRow(index, { target: v as GGenTarget | "" })}
          />
          <button
            type="button"
            className="link"
            onClick={() =>
              props.onChange({ ...routes, rows: routes.rows.filter((_, i) => i !== index) })
            }
          >
            {t.settings.remove}
          </button>
        </Row>
      ))}
      <div>
        <button
          type="button"
          className="link"
          onClick={() =>
            props.onChange({ ...routes, rows: [...routes.rows, { model: "", target: "" }] })
          }
        >
          {m.addModel}
        </button>
      </div>
    </div>
  );
}

function GpuRows(props: { rows: string[]; onChange: (rows: string[]) => void }) {
  const { rows } = props;
  const swap = (a: number, b: number) => {
    const next = [...rows];
    [next[a], next[b]] = [next[b]!, next[a]!];
    props.onChange(next);
  };

  return (
    <div className="field">
      <span className="field-label">{m.runpod.gpus}</span>
      <span className="field-note">{m.runpod.gpusNote}</span>
      {rows.map((gpu, index) => (
        <Row key={index}>
          <Field
            value={gpu}
            placeholder="NVIDIA A40"
            onChange={(v) => props.onChange(rows.map((g, i) => (i === index ? v : g)))}
          />
          <button
            type="button"
            className="link"
            aria-label={m.runpod.moveUp}
            disabled={index === 0}
            onClick={() => swap(index, index - 1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="link"
            aria-label={m.runpod.moveDown}
            disabled={index === rows.length - 1}
            onClick={() => swap(index, index + 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="link"
            onClick={() => props.onChange(rows.filter((_, i) => i !== index))}
          >
            {t.settings.remove}
          </button>
        </Row>
      ))}
      <div>
        <button type="button" className="link" onClick={() => props.onChange([...rows, ""])}>
          {m.runpod.addGpu}
        </button>
      </div>
    </div>
  );
}

function deviceLabel(device: GGenDevice): string {
  return `#${device.index} ${device.name} · ${Math.round(device.memoryTotal / 2 ** 30)} GB`;
}

function Components(props: { components: Record<string, unknown> }) {
  const models = Object.entries(props.components).filter(([, slots]) => isJsonObject(slots));
  if (models.length === 0) return null;
  return (
    <Subsection title={m.components.title} note={m.components.note}>
      <div className="components">
        {models.map(([model, slots]) => (
          <div key={model} className="component-model">
            <code>{model}</code>
            {Object.entries(slots as Record<string, unknown>).map(([slot, weights]) => {
              const w = isJsonObject(weights) ? weights : {};
              const loras = Array.isArray(w.loras) ? w.loras.filter(isJsonObject) : [];
              return (
                <dl key={slot} className="component-slot">
                  <dt>{slot}</dt>
                  <dd>{typeof w.file === "string" ? w.file : ""}</dd>
                  {typeof w.url === "string" && (
                    <>
                      <dt>url</dt>
                      <dd>{w.url}</dd>
                    </>
                  )}
                  {typeof w.sha256 === "string" && (
                    <>
                      <dt>sha256</dt>
                      <dd>{w.sha256}</dd>
                    </>
                  )}
                  {loras.map((lora, index) => (
                    <Fragment key={index}>
                      <dt>{m.components.lora}</dt>
                      <dd>
                        {String(lora.file)}
                        {typeof lora.strength === "number" && ` × ${lora.strength}`}
                      </dd>
                    </Fragment>
                  ))}
                </dl>
              );
            })}
          </div>
        ))}
      </div>
    </Subsection>
  );
}

export function GGenSection(
  props: LayeredFields & {
    /** Every field as the open layer shows it. */
    view: Draft;
    info: GGenInfo | null;
    keys: CredentialEntry[] | null;
    components: Record<string, unknown>;
  },
) {
  const { shown, set, layered, view, info } = props;

  const field = (
    key: TextKey,
    opts: { label: string; placeholder?: string; note?: ReactNode; type?: "number" },
  ) => layered(key, <Field {...opts} value={shown(key)} onChange={(v) => set(key, v)} />);

  const backend = shown("ggenBackend") || info?.autoBackend;
  const devices = info?.devices?.filter((d) => d.backend === backend);

  return (
    <Section title="ggen" note={m.note}>
      <Subsection title={m.routes}>
        {layered(
          "ggenRoutes",
          <Routes
            routes={shown("ggenRoutes")}
            onChange={(routes) => set("ggenRoutes", routes)}
            models={info?.models ?? null}
          />,
        )}
        {ggenIssues(view).map((issue) => (
          <p key={issue} className="field-issue">
            {issue}
          </p>
        ))}
      </Subsection>

      <Subsection title={m.serve.title} note={m.serve.note}>
        {field("ggenUrl", { label: m.serve.url, placeholder: "http://gpu-host:8080" })}
        <KeyState name="GGEN_API_KEY" keys={props.keys} />
      </Subsection>

      <Subsection title={m.runpod.title} note={m.runpod.note}>
        {layered(
          "runpodGpus",
          <GpuRows rows={shown("runpodGpus")} onChange={(rows) => set("runpodGpus", rows)} />,
        )}
        {field("runpodName", {
          label: m.runpod.name,
          placeholder: m.runpod.namePlaceholder,
          note: m.runpod.nameNote,
        })}
        <Row>
          {field("runpodContainerDisk", {
            label: m.runpod.containerDisk,
            type: "number",
            placeholder: "100",
            note: m.runpod.containerDiskNote,
          })}
          {field("runpodUnusedTimeout", {
            label: m.runpod.unusedTimeout,
            type: "number",
            placeholder: "300",
            note: m.runpod.unusedTimeoutNote,
          })}
        </Row>
        <KeyState name="RUNPOD_API_KEY" keys={props.keys} />
      </Subsection>

      <Subsection title={m.local.title}>
        <Row>
          {layered(
            "ggenBackend",
            <Select
              label={m.local.backend}
              value={shown("ggenBackend")}
              options={[
                { value: "", label: m.local.backendAuto(info?.autoBackend ?? null) },
                ...GGEN_BACKENDS.filter((b) => b !== "auto").map((b) => ({ value: b, label: b })),
              ]}
              onChange={(v) => set("ggenBackend", v)}
            />,
          )}
          {layered(
            "ggenDevice",
            <Field
              label={m.local.device}
              type="number"
              value={shown("ggenDevice")}
              placeholder="0"
              suggestions={devices?.map((d) => ({ value: String(d.index), label: deviceLabel(d) }))}
              note={info !== null && info.devices === null ? m.local.deviceUnlisted : undefined}
              onChange={(v) => set("ggenDevice", v)}
            />,
          )}
        </Row>
        {field("ggenModelDir", { label: m.local.modelDir, placeholder: ".konte/ggen/models/" })}
      </Subsection>

      <Components components={props.components} />
    </Section>
  );
}
