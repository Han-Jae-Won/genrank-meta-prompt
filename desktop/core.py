"""Python GUI 및 CLI 공용 코어 엔진 (Next.js 웹 스튜디오와 100% 동일한 규칙 공유).

- 멀티 팩 템플릿 로더 & 프롬프트 렌더러 (templates/packs.json, packs/*, shared/*)
- 통합 블록 분할기 (SHOT / TRACK / OPTION / TASK 자동 분할 및 EDIT/NOTE 제외 복사)
- 인텔리전스 도움말 & 상황 인지형 스마트 코치 엔진 (templates/help_kb.json)
- 웹 스튜디오 호환 통합 작업 세션(.json) 저장/불러오기
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path


def _base_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    return Path(__file__).resolve().parent.parent


BASE_DIR = _base_dir()
TEMPLATES_DIR = BASE_DIR / "templates"
PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z_]+:)?([^{}\s]+)\s*\}\}")
BLOCK_HEADER_RE = re.compile(
    r"^\s*#{0,4}\s*\**\s*(SHOT|TRACK|OPTION|TASK|CLIP|PROMPT)\s*(\d+)\b.*$",
    re.IGNORECASE | re.MULTILINE,
)
TRAILER_ANCHORS = (
    "avoid:",
    "verify:",
    "검증:",
    "domain suggestions:",
    "competitor swap test:",
)
PRIMARY_IDEA_KEYS = (
    "topic",
    "idea",
    "song_info",
    "theme",
    "brand_context",
    "concept_desc",
)
SESSION_VERSION = 2


class RenderError(ValueError):
    pass


def load_catalog(templates_dir: Path = TEMPLATES_DIR) -> dict:
    return json.loads((templates_dir / "packs.json").read_text(encoding="utf-8"))


def load_help_kb(templates_dir: Path = TEMPLATES_DIR) -> dict:
    return json.loads((templates_dir / "help_kb.json").read_text(encoding="utf-8"))


def load_pack_manifest(pack_id: str, templates_dir: Path = TEMPLATES_DIR) -> dict:
    path = templates_dir / "packs" / pack_id / "manifest.json"
    if not path.exists():
        raise RenderError(f"존재하지 않는 카테고리 팩입니다: {pack_id}")
    return json.loads(path.read_text(encoding="utf-8"))


def default_values(manifest: dict) -> dict[str, str]:
    return {v["id"]: str(v.get("default", "")) for v in manifest["variables"]}


def all_prompt_steps(manifest: dict) -> list[dict]:
    ordered = sorted(manifest["steps"], key=lambda s: s.get("order", 0))
    return [manifest["oneshot"], manifest["master"], *ordered]


def find_step(manifest: dict, step_id: str) -> dict:
    for step in all_prompt_steps(manifest):
        if step["id"] == step_id:
            return step
    raise RenderError(f"없는 단계입니다: {step_id}")


def _resolve_variable_text(var: dict, raw_value) -> str:
    val_str = "" if raw_value is None else str(raw_value)
    kind = var["type"]
    if kind == "select":
        for opt in var.get("options", []):
            if str(opt["value"]) == val_str:
                return opt["prompt"]
        raise RenderError(f"'{var['id']}'에 없는 옵션입니다: {val_str}")
    if kind == "number":
        trimmed = val_str.strip()
        if not re.match(r"^-?\d+$", trimmed):
            raise RenderError(f"'{var['id']}' 값이 숫자가 아닙니다: {val_str}")
        num = int(trimmed)
        lo, hi = var.get("min"), var.get("max")
        if (lo is not None and num < lo) or (hi is not None and num > hi):
            raise RenderError(f"'{var['id']}' 값은 {lo}~{hi} 사이여야 합니다: {num}")
        return str(num)
    text = val_str.strip()
    return text if text else var.get("empty_prompt", "")


def _read_template_file(pack_id: str, rel_path: str, templates_dir: Path) -> str:
    clean = rel_path.replace("\\", "/").lstrip("/")
    pack_file = templates_dir / "packs" / pack_id / clean
    if pack_file.exists():
        return pack_file.read_text(encoding="utf-8")
    if clean.startswith("shared/"):
        shared_file = templates_dir / clean
        if shared_file.exists():
            return shared_file.read_text(encoding="utf-8")
    alt_shared = templates_dir / "shared" / clean
    if alt_shared.exists():
        return alt_shared.read_text(encoding="utf-8")
    raise RenderError(f"템플릿 파일을 찾을 수 없습니다: {clean}")


def render_prompt(
    pack_id: str,
    step_id: str,
    values: dict | None = None,
    inputs: dict | None = None,
    templates_dir: Path = TEMPLATES_DIR,
) -> str:
    manifest = load_pack_manifest(pack_id, templates_dir)
    step = find_step(manifest, step_id)
    merged = default_values(manifest)
    if values:
        merged.update({k: str(v) for k, v in values.items()})
    safe_inputs = inputs or {}

    variables = {v["id"]: v for v in manifest["variables"]}
    step_inputs = {i["id"]: i for i in step.get("inputs", [])}

    def replace(match: re.Match, depth: int) -> str:
        kind = (match.group(1) or "").rstrip(":")
        key = match.group(2)
        if kind == "include":
            if depth > 5:
                raise RenderError("include가 너무 깊게 중첩되었습니다.")
            included = _read_template_file(pack_id, key, templates_dir).strip()
            return PLACEHOLDER_RE.sub(lambda m: replace(m, depth + 1), included)
        if kind == "input":
            spec = step_inputs.get(key)
            if spec is None:
                raise RenderError(f"manifest에 정의되지 않은 입력입니다: {key}")
            text = str(safe_inputs.get(key, "") or "").strip()
            if text:
                return text
            if spec.get("optional"):
                return spec.get("empty_prompt", "(없음)")
            return f"[여기에 '{spec['label']}' 내용을 붙여넣으세요]"
        if kind:
            raise RenderError(f"알 수 없는 자리표시자 종류입니다: {kind}")
        if key not in variables:
            raise RenderError(f"manifest에 정의되지 않은 변수입니다: {key}")
        return _resolve_variable_text(variables[key], merged.get(key))

    template = _read_template_file(pack_id, step["file"], templates_dir)
    return PLACEHOLDER_RE.sub(lambda m: replace(m, 0), template).strip() + "\n"


# ---------------- 블록 분할기 (SHOT / TRACK / OPTION / TASK) ----------------


@dataclass
class SplitBlock:
    kind: str
    number: int
    title: str
    body: str


def _cut_block_trailer(body: str) -> str:
    lines = body.splitlines()
    anchor_idx = -1
    for idx, line in enumerate(lines):
        low = line.strip().lower()
        if any(low.startswith(p) for p in TRAILER_ANCHORS) or low.startswith("edit:") or low.startswith("note:"):
            anchor_idx = idx
    if anchor_idx < 0:
        return body

    keep = list(lines[: anchor_idx + 1])
    for extra in lines[anchor_idx + 1 :]:
        trimmed = extra.strip()
        upper = trimmed.upper()
        if upper.startswith("EDIT:") or upper.startswith("NOTE:"):
            keep.append(extra)
        elif trimmed.startswith("-") and len(keep) == anchor_idx + 1:
            keep.append(extra)
        elif trimmed:
            break
    return "\n".join(keep).strip()


def split_blocks(text: str) -> list[SplitBlock]:
    matches = list(BLOCK_HEADER_RE.finditer(text))
    blocks: list[SplitBlock] = []
    for idx, m in enumerate(matches):
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        chunk = text[m.end() : end]
        cleaned = [ln for ln in chunk.splitlines() if not ln.strip().startswith("```")]
        body = "\n".join(cleaned).strip()
        if idx + 1 == len(matches):
            body = _cut_block_trailer(body)
        title = m.group(0).strip().lstrip("#* ").rstrip("* ")
        blocks.append(
            SplitBlock(
                kind=m.group(1).upper(),
                number=int(m.group(2)),
                title=title,
                body=body,
            )
        )
    return blocks


def block_clean_prompt(block: SplitBlock) -> str:
    filtered = [
        ln
        for ln in block.body.splitlines()
        if not ln.strip().upper().startswith("EDIT:")
        and not ln.strip().upper().startswith("NOTE:")
    ]
    clean_body = "\n".join(filtered).strip()
    if block.kind in ("SHOT", "CLIP"):
        return clean_body
    return f"### {block.title}\n{clean_body}".strip()


# ---------------- 인텔리전스 도움말 & 스마트 코치 ----------------


def find_primary_text_var_id(manifest: dict) -> str | None:
    var_ids = {v["id"] for v in manifest["variables"]}
    for key in PRIMARY_IDEA_KEYS:
        if key in var_ids:
            return key
    for v in manifest["variables"]:
        if v["type"] == "text":
            return v["id"]
    return None


@dataclass
class CoachDiagnosis:
    readiness_score: int
    next_action_title: str
    next_action_detail: str
    playbooks: list[dict]
    tips: list[str]


def diagnose_context(
    pack_meta: dict,
    manifest: dict,
    step: dict,
    values: dict[str, str],
    inputs: dict[str, str],
    help_kb: dict,
    easy_mode: bool = True,
) -> CoachDiagnosis:
    primary_key = find_primary_text_var_id(manifest)
    idea_filled = bool((values.get(primary_key, "") if primary_key else "ok").strip())
    req_inputs = [i for i in step.get("inputs", []) if not i.get("optional")]
    missing = [i["label"] for i in req_inputs if not inputs.get(i["id"], "").strip()]

    score = 65 + (20 if idea_filled else 0) + (15 if not missing else -min(35, len(missing) * 25))
    score = max(25, min(100, score))

    if missing:
        next_title = f"먼저 '{missing[0]}' 입력칸에 이전 단계 AI 답변을 붙여넣으세요."
        next_detail = "입력 없이 한 번에 결과를 뽑으려면 맨 위 [⚡ 원샷 프롬프트]를 선택하세요."
    elif not idea_filled and easy_mode:
        next_title = "위쪽 [추천 프리셋] 버튼을 누르거나 주제를 한 줄 적어 보세요!"
        next_detail = f"비워 두고 바로 [프롬프트 복사]를 눌러도 됩니다. ({pack_meta['pasteGuide']})"
    else:
        next_title = "지금 [프롬프트 복사] 버튼을 눌러 AI에 붙여넣으세요!"
        next_detail = pack_meta["pasteGuide"]

    playbooks: list[dict] = []
    seen: set[str] = set()
    pb_map = help_kb.get("tool_playbooks", {})
    for tk in ("music_tool", "video_tool", "ai_tool"):
        sel = values.get(tk)
        if not sel:
            continue
        keys = ["suno", "udio"] if sel == "both" else [sel]
        for k in keys:
            if k in pb_map and k not in seen:
                seen.add(k)
                playbooks.append(pb_map[k])

    tips: list[str] = []
    if not idea_filled:
        tips.append("주제 칸에 '누가 어떤 상황에서 겪는 일인지' 한 줄만 적으면 결과물 독창성이 크게 올라갑니다.")
    else:
        tips.append("입력하신 주제와 식상한 AI 추상어 금지 규칙이 프롬프트에 자동 반영되었습니다.")

    pid = pack_meta["id"]
    if pid in ("shortform", "music_video"):
        tips.append("영문 Character DNA가 모든 SHOT에 고정되며, 한글 자막은 EDIT 메모로 분리되어 글자 깨짐을 막습니다.")
    elif pid == "music":
        tips.append("Suno 사용 시 Custom 모드를 켜고 Lyrics 칸과 Style of Music 칸에 각각 나누어 붙여넣으세요.")
    elif pid in ("slogan", "naming"):
        tips.append("발음 테스트와 경쟁사 치환 검증이 작동 중입니다. 마음에 드는 이름은 [주제 전체 공유]로 음악·숏폼에 이어 쓰세요.")

    return CoachDiagnosis(
        readiness_score=score,
        next_action_title=next_title,
        next_action_detail=next_detail,
        playbooks=playbooks,
        tips=tips,
    )


def search_help_kb(help_kb: dict, query: str) -> list[dict]:
    q = query.strip().lower()
    faqs = help_kb.get("faq", [])
    if not q:
        return faqs
    tokens = [t for t in q.split() if t]
    scored: list[tuple[int, dict]] = []
    for item in faqs:
        title = item["title"].lower()
        ans = item["answer"].lower()
        kws = [k.lower() for k in item.get("keywords", [])]
        sc = 0
        for tok in tokens:
            if any(tok in k or k in tok for k in kws):
                sc += 5
            if tok in title:
                sc += 4
            if tok in ans:
                sc += 2
        if sc > 0:
            scored.append((sc, item))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored]


# ---------------- 통합 작업 세션 저장/불러오기 (Web 호환) ----------------


@dataclass
class PackState:
    values: dict[str, str] = field(default_factory=dict)
    inputs: dict[str, str] = field(default_factory=dict)
    blocks_output: str = ""
    done_blocks: list[int] = field(default_factory=list)


@dataclass
class UnifiedSession:
    active_pack: str = "brand_campaign"
    easy_mode: bool = True
    pack_states: dict[str, PackState] = field(default_factory=dict)

    @classmethod
    def create_default(cls, templates_dir: Path = TEMPLATES_DIR) -> "UnifiedSession":
        catalog = load_catalog(templates_dir)
        states: dict[str, PackState] = {}
        for p in catalog["packs"]:
            manifest = load_pack_manifest(p["id"], templates_dir)
            states[p["id"]] = PackState(values=default_values(manifest))
        return cls(
            active_pack=catalog.get("default_pack", "brand_campaign"),
            easy_mode=True,
            pack_states=states,
        )

    def to_json(self) -> str:
        payload = {
            "version": SESSION_VERSION,
            "active_pack": self.active_pack,
            "easy_mode": self.easy_mode,
            "pack_states": {
                pid: {
                    "values": st.values,
                    "inputs": st.inputs,
                    "blocks_output": st.blocks_output,
                    "done_blocks": st.done_blocks,
                }
                for pid, st in self.pack_states.items()
            },
        }
        return json.dumps(payload, ensure_ascii=False, indent=2)

    @classmethod
    def from_json(cls, text: str, templates_dir: Path = TEMPLATES_DIR) -> "UnifiedSession":
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ValueError("작업 파일 형식이 올바르지 않습니다.")
        session = cls.create_default(templates_dir)

        # v1 호환
        if "values" in data and "pack_states" not in data:
            if "app_web" in session.pack_states:
                session.active_pack = "app_web"
                session.pack_states["app_web"].values.update(
                    {k: str(v) for k, v in data.get("values", {}).items()}
                )
                session.pack_states["app_web"].inputs.update(
                    {k: str(v) for k, v in data.get("inputs", {}).items()}
                )
                session.pack_states["app_web"].blocks_output = str(
                    data.get("tasks_output", data.get("veo_output", ""))
                )
            return session

        if "pack_states" not in data or not isinstance(data["pack_states"], dict):
            raise ValueError("작업 파일에 'pack_states' 항목이 없습니다.")

        if data.get("active_pack") in session.pack_states:
            session.active_pack = data["active_pack"]
        if isinstance(data.get("easy_mode"), bool):
            session.easy_mode = data["easy_mode"]

        for pid, raw_st in data["pack_states"].items():
            if pid not in session.pack_states or not isinstance(raw_st, dict):
                continue
            manifest = load_pack_manifest(pid, templates_dir)
            valid_vars = {v["id"]: v for v in manifest["variables"]}
            st = session.pack_states[pid]
            for k, v in (raw_st.get("values") or {}).items():
                if k not in valid_vars:
                    continue
                spec = valid_vars[k]
                sv = str(v)
                if spec["type"] == "select" and not any(
                    str(o["value"]) == sv for o in spec.get("options", [])
                ):
                    continue
                st.values[k] = sv
            st.inputs = {k: str(v) for k, v in (raw_st.get("inputs") or {}).items()}
            st.blocks_output = str(raw_st.get("blocks_output", ""))
            st.done_blocks = [
                int(n) for n in (raw_st.get("done_blocks") or []) if isinstance(n, int)
            ]
        return session

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(self.to_json(), encoding="utf-8")

    @classmethod
    def load(cls, path: Path, templates_dir: Path = TEMPLATES_DIR) -> "UnifiedSession":
        return cls.from_json(path.read_text(encoding="utf-8"), templates_dir)


def autosave_path() -> Path:
    return Path.home() / ".genrank_creative_studio" / "autosave.json"
