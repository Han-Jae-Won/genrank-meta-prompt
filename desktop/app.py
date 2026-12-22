"""통합 크리에이티브 & App·Web 메타 프롬프트 스튜디오 — Python 데스크톱 GUI (PySide6).

지원 분야: 통합 캠페인 / 숏폼 / 뮤직비디오 / 음악(Suno·Udio) / 슬로건 / 네이밍 / App·Web
특징:
- 쉬운 3클릭 모드 & 전문가 상세 모드 원클릭 전환
- 상황 인지형 인텔리전스 스마트 코치 & 실시간 Q&A 검색 도움말 센터
- SHOT / TRACK / OPTION / TASK 통합 분할 도우미 (EDIT/NOTE 메모 복사 시 자동 제거)
- Next.js 웹 스튜디오와 동일한 templates/ 및 .json 작업 파일 완벽 호환
"""
from __future__ import annotations

import sys
from pathlib import Path

from PySide6.QtCore import Qt, QTimer
from PySide6.QtGui import QAction, QFont, QGuiApplication, QKeySequence
from PySide6.QtWidgets import (
    QApplication,
    QButtonGroup,
    QCheckBox,
    QComboBox,
    QFileDialog,
    QFormLayout,
    QGroupBox,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMessageBox,
    QPlainTextEdit,
    QProgressBar,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QSplitter,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

sys.path.insert(0, str(Path(__file__).resolve().parent))

import core  # noqa: E402

APP_TITLE = "통합 크리에이티브 & App·Web 프롬프트 스튜디오"

SAMPLE_BLOCKS = """AI 응답 예시입니다.

```
### TRACK 1 — 브랜드 시그니처 테마곡 (Suno)
Style of Music (Suno): upbeat modern K-pop synth-pop, 122 BPM, airy female vocal, catchy hook
Lyrics:
[Intro]
[Chorus]
한 입에 깨어나는 아침, 소금과 구름!
NOTE: Suno Custom 모드에서 Lyrics와 Style 칸에 나누어 붙여넣으세요.
```

```
### SHOT 1 — (6s, 첫 3초 훅)
Format: 9:16 vertical
Shot: extreme close-up
Action: Warm golden sea-salt bread cracks open in slow motion.
Camera: slow push-in
Avoid: face distortion, morphing, on-screen text, subtitles
EDIT: 화면 중앙 자막 "새벽 6시 줄 서는 한 입" 추가
```
"""


class DynamicConditionForm(QWidget):
    """현재 선택된 카테고리 팩의 manifest.json과 쉬운/상세 모드에 맞춰 입력 폼을 구성."""

    def __init__(self, on_change):
        super().__init__()
        self._on_change = on_change
        self._widgets: dict[str, QWidget] = {}
        self._rows: dict[str, tuple[QLabel, QWidget]] = {}
        self._vars: dict[str, dict] = {}
        self.layout_form = QFormLayout(self)
        self.layout_form.setFieldGrowthPolicy(QFormLayout.AllNonFixedFieldsGrow)

    def build_for_manifest(self, manifest: dict, values: dict[str, str], easy_mode: bool, easy_ids: list[str]) -> None:
        while self.layout_form.count():
            item = self.layout_form.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        self._widgets.clear()
        self._rows.clear()
        self._vars = {v["id"]: v for v in manifest["variables"]}
        easy_set = set(easy_ids)

        for var in manifest["variables"]:
            vid = var["id"]
            label = QLabel(var["label"])
            widget = self._create_widget(var, values.get(vid, str(var.get("default", ""))))
            self._widgets[vid] = widget
            self._rows[vid] = (label, widget)
            self.layout_form.addRow(label, widget)

            visible = (not easy_mode) or (vid in easy_set) or (not easy_set)
            label.setVisible(visible)
            widget.setVisible(visible)

    def _create_widget(self, var: dict, current_val: str) -> QWidget:
        kind = var["type"]
        if kind == "select":
            box = QComboBox()
            for opt in var.get("options", []):
                box.addItem(opt["label"], opt["value"])
                box.setItemData(box.count() - 1, opt["prompt"], Qt.ToolTipRole)
            idx = box.findData(current_val)
            box.setCurrentIndex(idx if idx >= 0 else 0)
            box.currentIndexChanged.connect(self._on_change)
            return box
        if kind == "number":
            spin = QSpinBox()
            spin.setRange(var.get("min", 0), var.get("max", 999))
            try:
                spin.setValue(int(current_val))
            except ValueError:
                spin.setValue(int(var.get("default", 1)))
            spin.valueChanged.connect(self._on_change)
            return spin

        edit = QPlainTextEdit()
        edit.setPlaceholderText("한 줄만 적어도 충분합니다! (비워 두면 AI가 최적 주제를 자동 제안)")
        edit.setFixedHeight(78 if var.get("multiline") else 56)
        edit.setPlainText(current_val)
        edit.textChanged.connect(self._on_change)
        return edit

    def collect_values(self) -> dict[str, str]:
        out: dict[str, str] = {}
        for vid, w in self._widgets.items():
            if isinstance(w, QComboBox):
                out[vid] = str(w.currentData())
            elif isinstance(w, QSpinBox):
                out[vid] = str(w.value())
            elif isinstance(w, QPlainTextEdit):
                out[vid] = w.toPlainText()
        return out


class PromptBuilderTab(QWidget):
    """원샷 / 올인원 / 단계별 프롬프트 조립 및 복사 탭."""

    def __init__(self, win: "MainWindow"):
        super().__init__()
        self.win = win
        self.step_list: list[dict] = []
        self._input_edits: dict[str, QPlainTextEdit] = {}

        self.steps_widget = QListWidget()
        self.steps_widget.setMaximumWidth(250)
        self.steps_widget.currentRowChanged.connect(self._on_step_changed)

        self.header_info = QLabel()
        self.header_info.setWordWrap(True)
        self.header_info.setStyleSheet(
            "background: #f1f5f9; border-radius: 8px; padding: 8px; color: #1e293b;"
        )

        self.inputs_box = QGroupBox("이전 단계에서 AI가 준 답 붙여넣기")
        self.inputs_layout = QVBoxLayout(self.inputs_box)

        self.preview = QPlainTextEdit()
        self.preview.setReadOnly(True)
        self.preview.setFont(QFont("Consolas, Malgun Gothic, monospace", 10))

        self.status_lbl = QLabel()
        self.copy_btn = QPushButton("📋 프롬프트 복사하기")
        self.copy_btn.setMinimumHeight(38)
        self.copy_btn.setStyleSheet(
            "font-weight: bold; background-color: #10b981; color: #052e16; padding: 6px 16px; border-radius: 6px;"
        )
        self.copy_btn.clicked.connect(self.copy_prompt)

        self.save_btn = QPushButton("파일로 저장…")
        self.save_btn.setMinimumHeight(38)
        self.save_btn.clicked.connect(self.save_prompt)

        self.next_btn = QPushButton("다음 단계 →")
        self.next_btn.setMinimumHeight(38)
        self.next_btn.clicked.connect(
            lambda: self.steps_widget.setCurrentRow(self.steps_widget.currentRow() + 1)
        )

        btn_row = QHBoxLayout()
        btn_row.addWidget(self.status_lbl)
        btn_row.addStretch()
        btn_row.addWidget(self.save_btn)
        btn_row.addWidget(self.copy_btn)
        btn_row.addWidget(self.next_btn)

        right = QWidget()
        rl = QVBoxLayout(right)
        rl.setContentsMargins(0, 0, 0, 0)
        rl.addWidget(self.header_info)
        rl.addWidget(self.inputs_box)
        rl.addWidget(QLabel("완성된 프롬프트 미리보기"))
        rl.addWidget(self.preview, 1)
        rl.addLayout(btn_row)

        layout = QHBoxLayout(self)
        layout.addWidget(self.steps_widget)
        layout.addWidget(right, 1)

    def load_pack_steps(self, manifest: dict) -> None:
        self.step_list = core.all_prompt_steps(manifest)
        self.steps_widget.blockSignals(True)
        self.steps_widget.clear()
        for step in self.step_list:
            item = QListWidgetItem(step["title"])
            item.setToolTip(step["description"])
            self.steps_widget.addItem(item)
        self.steps_widget.setCurrentRow(0)
        self.steps_widget.blockSignals(False)
        self._on_step_changed(0)

    def current_step(self) -> dict:
        row = max(0, self.steps_widget.currentRow())
        return self.step_list[min(row, len(self.step_list) - 1)]

    def _on_step_changed(self, row: int) -> None:
        if row < 0 or not self.step_list:
            return
        step = self.step_list[row]
        pack_meta = self.win.current_pack_meta()
        self.header_info.setText(
            f"<b>{step['title']}</b><br>{step['description']}<br>"
            f"<span style='color:#047857;'><b>📌 사용처:</b> {pack_meta['pasteGuide']}</span>"
        )
        self.next_btn.setEnabled(row < len(self.step_list) - 1)
        self._rebuild_inputs(step)
        self.refresh_preview()
        self.win.refresh_coach()

    def _rebuild_inputs(self, step: dict) -> None:
        while self.inputs_layout.count():
            item = self.inputs_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
            elif item.layout():
                while item.layout().count():
                    sub = item.layout().takeAt(0)
                    if sub.widget():
                        sub.widget().deleteLater()
        self._input_edits.clear()
        specs = step.get("inputs", [])
        self.inputs_box.setVisible(bool(specs))
        pack_state = self.win.current_pack_state()

        for spec in specs:
            top_row = QHBoxLayout()
            tag = " (선택)" if spec.get("optional") else " (필수)"
            top_row.addWidget(QLabel(spec["label"] + tag))
            top_row.addStretch()
            paste_btn = QPushButton("클립보드 붙여넣기")
            top_row.addWidget(paste_btn)
            self.inputs_layout.addLayout(top_row)

            edit = QPlainTextEdit()
            edit.setPlaceholderText("이전 단계 AI 응답을 여기에 붙여넣으세요.")
            edit.setFixedHeight(74)
            edit.setPlainText(pack_state.inputs.get(spec["id"], ""))
            edit.textChanged.connect(lambda sid=spec["id"], e=edit: self._on_input(sid, e))
            paste_btn.clicked.connect(
                lambda _=False, e=edit: e.setPlainText(QGuiApplication.clipboard().text())
            )
            self._input_edits[spec["id"]] = edit
            self.inputs_layout.addWidget(edit)

    def _on_input(self, input_id: str, edit: QPlainTextEdit) -> None:
        self.win.current_pack_state().inputs[input_id] = edit.toPlainText()
        self.win.mark_dirty()
        self.refresh_preview()
        self.win.refresh_coach()

    def refresh_preview(self) -> None:
        if not self.step_list:
            return
        step = self.current_step()
        st = self.win.current_pack_state()
        try:
            rendered = core.render_prompt(
                self.win.session.active_pack,
                step["id"],
                st.values,
                st.inputs,
            )
        except (core.RenderError, ValueError, OSError) as exc:
            self.preview.setPlainText(f"프롬프트를 만들 수 없습니다.\n\n{exc}")
            self.copy_btn.setEnabled(False)
            self.status_lbl.setText("")
            return

        self.preview.setPlainText(rendered)
        self.copy_btn.setEnabled(True)
        missing = [
            s["label"]
            for s in step.get("inputs", [])
            if not s.get("optional") and not st.inputs.get(s["id"], "").strip()
        ]
        warn = f" · 비어 있는 필수 입력: {', '.join(missing)}" if missing else ""
        self.status_lbl.setText(f"{len(rendered):,}자{warn}")

    def copy_prompt(self) -> None:
        QGuiApplication.clipboard().setText(self.preview.toPlainText())
        guide = self.win.current_pack_meta()["pasteGuide"]
        self.win.statusBar().showMessage(f"✅ 복사 완료! {guide}", 5000)

    def save_prompt(self) -> None:
        step = self.current_step()
        default_name = f"{self.win.session.active_pack}_{step['id']}.md"
        path, _ = QFileDialog.getSaveFileName(
            self, "프롬프트 저장", default_name, "Markdown (*.md);;텍스트 (*.txt)"
        )
        if path:
            Path(path).write_text(self.preview.toPlainText(), encoding="utf-8")
            self.win.statusBar().showMessage(f"저장 완료: {path}", 4000)


class BlockSplitterTab(QWidget):
    """SHOT / TRACK / OPTION / TASK 통합 분할 도우미 탭."""

    def __init__(self, win: "MainWindow"):
        super().__init__()
        self.win = win
        self.blocks: list[core.SplitBlock] = []

        self.title_lbl = QLabel("AI가 출력한 결과 전체를 붙여넣고 [항목 나누기]를 누르세요.")
        sample_btn = QPushButton("샘플 넣어 보기")
        sample_btn.clicked.connect(self._load_sample)
        split_btn = QPushButton("항목 나누기")
        split_btn.clicked.connect(lambda: self.split_now(quiet=False))

        top_bar = QHBoxLayout()
        top_bar.addWidget(self.title_lbl)
        top_bar.addStretch()
        top_bar.addWidget(sample_btn)
        top_bar.addWidget(split_btn)

        self.source = QPlainTextEdit()
        self.source.setPlaceholderText(
            "'### SHOT 1'(영상 컷), '### TRACK 1'(음악), '### OPTION 1'(슬로건·네이밍), '### TASK 1'(코딩)을 모두 자동 인식합니다."
        )
        self.source.textChanged.connect(self._on_source_changed)

        self.list_widget = QListWidget()
        self.list_widget.currentRowChanged.connect(self._show_block)
        self.list_widget.itemChanged.connect(self._on_check_changed)

        self.detail = QPlainTextEdit()
        self.detail.setReadOnly(True)

        self.progress_lbl = QLabel()
        copy_one_btn = QPushButton("이 항목만 복사")
        copy_one_btn.clicked.connect(lambda: self.copy_current(advance=False))
        copy_next_btn = QPushButton("복사하고 다음 항목으로 →")
        copy_next_btn.setStyleSheet(
            "font-weight: bold; background-color: #10b981; color: #052e16; padding: 6px 14px; border-radius: 6px;"
        )
        copy_next_btn.clicked.connect(lambda: self.copy_current(advance=True))

        top_box = QWidget()
        tl = QVBoxLayout(top_box)
        tl.setContentsMargins(0, 0, 0, 0)
        tl.addLayout(top_bar)
        tl.addWidget(self.source, 1)

        bottom_box = QWidget()
        bl = QHBoxLayout(bottom_box)
        bl.setContentsMargins(0, 0, 0, 0)
        bl.addWidget(self.list_widget, 1)

        right = QVBoxLayout()
        right.addWidget(self.detail, 1)
        btns = QHBoxLayout()
        btns.addWidget(self.progress_lbl)
        btns.addStretch()
        btns.addWidget(copy_one_btn)
        btns.addWidget(copy_next_btn)
        right.addLayout(btns)
        bl.addLayout(right, 2)

        splitter = QSplitter(Qt.Vertical)
        splitter.addWidget(top_box)
        splitter.addWidget(bottom_box)
        splitter.setSizes([220, 420])

        layout = QVBoxLayout(self)
        layout.addWidget(splitter)

    def _load_sample(self) -> None:
        self.source.setPlainText(SAMPLE_BLOCKS)
        self.split_now(quiet=True)

    def _on_source_changed(self) -> None:
        st = self.win.current_pack_state()
        st.blocks_output = self.source.toPlainText()
        self.win.mark_dirty()

    def load_from_pack_state(self) -> None:
        st = self.win.current_pack_state()
        self.title_lbl.setText(f"🧩 {self.win.current_pack_meta()['splitterLabel']}")
        self.source.blockSignals(True)
        self.source.setPlainText(st.blocks_output)
        self.source.blockSignals(False)
        self.split_now(quiet=True, restore_done=set(st.done_blocks))

    def split_now(self, quiet: bool = False, restore_done: set[int] | None = None) -> None:
        self.blocks = core.split_blocks(self.source.toPlainText())
        done_indices = restore_done or set()
        self.list_widget.blockSignals(True)
        self.list_widget.clear()
        for idx, b in enumerate(self.blocks):
            item = QListWidgetItem(f"[{b.kind}] {b.title}")
            item.setFlags(item.flags() | Qt.ItemIsUserCheckable)
            item.setCheckState(Qt.Checked if idx in done_indices else Qt.Unchecked)
            self.list_widget.addItem(item)
        self.list_widget.blockSignals(False)

        if self.blocks:
            self.list_widget.setCurrentRow(0)
        else:
            self.detail.clear()
            if not quiet and self.source.toPlainText().strip():
                QMessageBox.information(
                    self,
                    APP_TITLE,
                    "'### SHOT 1', '### TRACK 1', '### OPTION 1', '### TASK 1' 형식의 머리줄을 찾지 못했습니다.",
                )
        self._sync_done_state()

    def _show_block(self, row: int) -> None:
        if 0 <= row < len(self.blocks):
            self.detail.setPlainText(self.blocks[row].body)

    def _on_check_changed(self) -> None:
        self._sync_done_state()
        self.win.mark_dirty()

    def _sync_done_state(self) -> None:
        done = [
            i
            for i in range(self.list_widget.count())
            if self.list_widget.item(i).checkState() == Qt.Checked
        ]
        self.win.current_pack_state().done_blocks = done
        self.progress_lbl.setText(
            f"완료 {len(done)} / {len(self.blocks)}" if self.blocks else ""
        )

    def copy_current(self, advance: bool) -> None:
        row = self.list_widget.currentRow()
        if not (0 <= row < len(self.blocks)):
            return
        QGuiApplication.clipboard().setText(core.block_clean_prompt(self.blocks[row]))
        self.list_widget.item(row).setCheckState(Qt.Checked)
        self._sync_done_state()
        self.win.statusBar().showMessage(
            f"✅ {self.blocks[row].title} 복사 완료 (EDIT/NOTE 메모 제외됨)", 4000
        )
        if advance and row + 1 < len(self.blocks):
            self.list_widget.setCurrentRow(row + 1)


class IntelligenceHelpTab(QWidget):
    """자연어 키워드 검색 및 원클릭 질문 칩을 지원하는 인텔리전스 도움말 센터 탭."""

    def __init__(self, help_kb: dict):
        super().__init__()
        self.help_kb = help_kb

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText(
            "궁금한 키워드를 검색하세요 (예: Suno 발음, 뮤비 얼굴 고정, 슬로건 안 촌스럽게, 어디에 붙여넣기...)"
        )
        self.search_input.setMinimumHeight(36)
        self.search_input.textChanged.connect(self.refresh_results)

        chips_row = QHBoxLayout()
        for q in help_kb.get("quick_questions", [])[:4]:
            btn = QPushButton(q)
            btn.clicked.connect(lambda _=False, text=q: self.search_input.setText(text))
            chips_row.addWidget(btn)
        clear_btn = QPushButton("전체 보기")
        clear_btn.clicked.connect(lambda: self.search_input.setText(""))
        chips_row.addWidget(clear_btn)

        self.results_view = QPlainTextEdit()
        self.results_view.setReadOnly(True)
        self.results_view.setFont(QFont("Malgun Gothic", 10))

        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("💡 인텔리전스 도움말 & 생성 AI 노하우 검색"))
        layout.addWidget(self.search_input)
        layout.addLayout(chips_row)
        layout.addWidget(self.results_view, 1)
        self.refresh_results()

    def refresh_results(self) -> None:
        items = core.search_help_kb(self.help_kb, self.search_input.text())
        if not items:
            self.results_view.setPlainText(
                "일치하는 도움말이 없습니다. 'Suno', '얼굴', '슬로건', '분할', '초보' 등으로 검색해 보세요."
            )
            return
        chunks = []
        for item in items:
            chunks.append(f"■ Q. {item['title']}\n{item['answer']}\n")
        self.results_view.setPlainText("\n" + ("\n" + "-" * 68 + "\n\n").join(chunks))


class MainWindow(QMainWindow):
    def __init__(self, session_path: Path | None = None):
        super().__init__()
        self.setWindowTitle(APP_TITLE)
        self.resize(1380, 880)

        self.catalog = core.load_catalog()
        self.help_kb = core.load_help_kb()
        self.manifests = {
            p["id"]: core.load_pack_manifest(p["id"]) for p in self.catalog["packs"]
        }
        self.pack_metas = {p["id"]: p for p in self.catalog["packs"]}

        self.session = core.UnifiedSession.create_default()
        self.current_file: Path | None = None
        self._autosave_timer = QTimer(
            self, singleShot=True, interval=1200, timeout=self._write_autosave
        )

        root = QWidget()
        root_layout = QVBoxLayout(root)
        self.setCentralWidget(root)

        # 1) 상단 카테고리 선택 바 + 쉬운 3클릭 모드 스위치
        top_bar = QHBoxLayout()
        self.pack_btn_group = QButtonGroup(self)
        self.pack_btn_group.setExclusive(True)
        self.pack_buttons: dict[str, QPushButton] = {}
        for p in self.catalog["packs"]:
            btn = QPushButton(p["shortName"])
            btn.setCheckable(True)
            btn.setMinimumHeight(36)
            btn.clicked.connect(lambda _=False, pid=p["id"]: self.switch_pack(pid))
            self.pack_btn_group.addButton(btn)
            self.pack_buttons[p["id"]] = btn
            top_bar.addWidget(btn)

        top_bar.addStretch()
        self.easy_chk = QCheckBox("✨ 쉬운 3클릭 모드 (핵심 항목만 표시)")
        self.easy_chk.setChecked(True)
        self.easy_chk.toggled.connect(self._on_easy_mode_toggled)
        top_bar.addWidget(self.easy_chk)

        help_jump_btn = QPushButton("💡 인텔리전스 도움말")
        help_jump_btn.setMinimumHeight(36)
        help_jump_btn.clicked.connect(lambda: self.tabs.setCurrentIndex(2))
        top_bar.addWidget(help_jump_btn)
        root_layout.addLayout(top_bar)

        # 2) 추천 프리셋 바 + 전 카테고리 주제 공유 버튼
        self.preset_bar = QHBoxLayout()
        root_layout.addLayout(self.preset_bar)

        # 3) 좌측(조건 폼 + 스마트 코치) / 우측(프롬프트·분할·도움말 탭) 스플리터
        left_panel = QWidget()
        left_layout = QVBoxLayout(left_panel)
        left_layout.setContentsMargins(0, 0, 0, 0)

        form_scroll = QScrollArea()
        form_scroll.setWidgetResizable(True)
        self.form_group = QGroupBox("프로젝트 조건")
        fg_layout = QVBoxLayout(self.form_group)
        self.form = DynamicConditionForm(self._on_form_changed)
        fg_layout.addWidget(self.form)
        fg_layout.addStretch()
        form_scroll.setWidget(self.form_group)
        form_scroll.setMinimumWidth(350)
        left_layout.addWidget(form_scroll, 3)

        # 인텔리전스 스마트 코치 박스
        coach_box = QGroupBox("🧠 인텔리전스 스마트 코치 (실시간 진단)")
        coach_layout = QVBoxLayout(coach_box)
        self.readiness_bar = QProgressBar()
        self.readiness_bar.setRange(0, 100)
        self.coach_text = QPlainTextEdit()
        self.coach_text.setReadOnly(True)
        self.coach_text.setMaximumHeight(190)
        coach_layout.addWidget(self.readiness_bar)
        coach_layout.addWidget(self.coach_text)
        left_layout.addWidget(coach_box, 2)

        self.tabs = QTabWidget()
        self.prompt_tab = PromptBuilderTab(self)
        self.splitter_tab = BlockSplitterTab(self)
        self.help_tab = IntelligenceHelpTab(self.help_kb)
        self.tabs.addTab(self.prompt_tab, "⚡ 프롬프트 만들기")
        self.tabs.addTab(self.splitter_tab, "🧩 통합 분할 도우미")
        self.tabs.addTab(self.help_tab, "💡 인텔리전스 도움말 센터")

        splitter = QSplitter()
        splitter.addWidget(left_panel)
        splitter.addWidget(self.tabs)
        splitter.setStretchFactor(1, 1)
        root_layout.addWidget(splitter, 1)

        self._build_menu()

        start = session_path or (
            core.autosave_path() if core.autosave_path().exists() else None
        )
        if start:
            self.open_session(start, quiet=start != session_path)
        else:
            self._apply_session_to_ui()

        self.statusBar().showMessage(
            "상단에서 만들 종류를 고르고 [추천 프리셋] 또는 한 줄 주제를 입력한 뒤 [프롬프트 복사하기]를 누르세요!"
        )

    def _build_menu(self) -> None:
        file_menu = self.menuBar().addMenu("파일")
        for label, shortcut, handler in [
            ("새 작업", QKeySequence.New, self.new_session),
            ("작업 열기 (.json)…", QKeySequence.Open, lambda: self.open_session()),
            ("작업 저장 (.json)", QKeySequence.Save, self.save_session),
            (
                "다른 이름으로 저장…",
                QKeySequence.SaveAs,
                lambda: self.save_session(ask=True),
            ),
        ]:
            act = QAction(label, self)
            act.setShortcut(shortcut)
            act.triggered.connect(handler)
            file_menu.addAction(act)

    def current_pack_meta(self) -> dict:
        return self.pack_metas[self.session.active_pack]

    def current_manifest(self) -> dict:
        return self.manifests[self.session.active_pack]

    def current_pack_state(self) -> core.PackState:
        return self.session.pack_states[self.session.active_pack]

    def switch_pack(self, pack_id: str) -> None:
        if pack_id not in self.manifests:
            return
        self.session.active_pack = pack_id
        self._apply_session_to_ui()
        self.mark_dirty()

    def _on_easy_mode_toggled(self, checked: bool) -> None:
        self.session.easy_mode = checked
        self._rebuild_form_only()
        self.refresh_coach()
        self.mark_dirty()

    def _rebuild_preset_bar(self) -> None:
        while self.preset_bar.count():
            item = self.preset_bar.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        meta = self.current_pack_meta()
        lbl = QLabel(f"<b>{meta['icon']} 예시 프리셋:</b>")
        self.preset_bar.addWidget(lbl)
        for preset in meta.get("presets", []):
            btn = QPushButton(preset["label"])
            btn.setToolTip(preset["desc"])
            btn.clicked.connect(lambda _=False, pr=preset: self._apply_preset(pr))
            self.preset_bar.addWidget(btn)

        self.preset_bar.addStretch()
        sync_btn = QPushButton("🔗 현재 주제를 전 카테고리에 공유")
        sync_btn.clicked.connect(self._sync_topic_across_packs)
        self.preset_bar.addWidget(sync_btn)

    def _apply_preset(self, preset: dict) -> None:
        st = self.current_pack_state()
        st.values.update({k: str(v) for k, v in preset["values"].items()})
        self._rebuild_form_only()
        self.prompt_tab.refresh_preview()
        self.refresh_coach()
        self.mark_dirty()
        self.statusBar().showMessage(
            f"'{preset['label']}' 프리셋이 적용되었습니다. 우측 [프롬프트 복사하기]를 누르세요!",
            4000,
        )

    def _sync_topic_across_packs(self) -> None:
        key = core.find_primary_text_var_id(self.current_manifest())
        idea = (self.current_pack_state().values.get(key, "") if key else "").strip()
        if not idea:
            QMessageBox.information(
                self, APP_TITLE, "먼저 현재 카테고리의 주제/설명 칸에 내용을 입력하거나 프리셋을 선택해 주세요."
            )
            return
        for pid, manifest in self.manifests.items():
            tkey = core.find_primary_text_var_id(manifest)
            if tkey:
                self.session.pack_states[pid].values[tkey] = idea
        self.mark_dirty()
        self.statusBar().showMessage(
            "현재 주제를 숏폼·뮤직비디오·음악·슬로건·네이밍 전 카테고리에 공유했습니다!", 5000
        )

    def _rebuild_form_only(self) -> None:
        meta = self.current_pack_meta()
        manifest = self.current_manifest()
        st = self.current_pack_state()
        mode_str = "쉬운 3클릭 모드" if self.session.easy_mode else "전문가 상세 모드"
        self.form_group.setTitle(f"{meta['icon']} {meta['name']} 조건 ({mode_str})")
        self.form.build_for_manifest(
            manifest, st.values, self.session.easy_mode, meta.get("easyVariables", [])
        )

    def _apply_session_to_ui(self) -> None:
        pid = self.session.active_pack
        if pid in self.pack_buttons:
            self.pack_buttons[pid].setChecked(True)
        self.easy_chk.blockSignals(True)
        self.easy_chk.setChecked(self.session.easy_mode)
        self.easy_chk.blockSignals(False)

        self._rebuild_preset_bar()
        self._rebuild_form_only()
        self.prompt_tab.load_pack_steps(self.current_manifest())
        self.splitter_tab.load_from_pack_state()
        self.refresh_coach()

    def _on_form_changed(self) -> None:
        st = self.current_pack_state()
        st.values.update(self.form.collect_values())
        self.mark_dirty()
        self.prompt_tab.refresh_preview()
        self.refresh_coach()

    def refresh_coach(self) -> None:
        if not self.prompt_tab.step_list:
            return
        st = self.current_pack_state()
        diag = core.diagnose_context(
            self.current_pack_meta(),
            self.current_manifest(),
            self.prompt_tab.current_step(),
            st.values,
            st.inputs,
            self.help_kb,
            self.session.easy_mode,
        )
        self.readiness_bar.setValue(diag.readiness_score)
        self.readiness_bar.setFormat(f"프롬프트 준비도 %p%")

        lines = [
            f"👉 지금 바로 할 일: {diag.next_action_title}",
            f"   {diag.next_action_detail}",
            "",
        ]
        for pb in diag.playbooks:
            lines.append(f"🎯 [{pb['name']}]")
            for step_txt in pb.get("steps", []):
                lines.append(f"  {step_txt}")
            lines.append("")
        for tip in diag.tips:
            lines.append(f"• {tip}")
        self.coach_text.setPlainText("\n".join(lines).strip())

    def mark_dirty(self) -> None:
        self._autosave_timer.start()

    def _write_autosave(self) -> None:
        try:
            self.session.save(core.autosave_path())
        except OSError:
            pass

    def new_session(self) -> None:
        if (
            QMessageBox.question(
                self, APP_TITLE, "모든 입력 내용을 초기화하고 새 작업을 시작할까요?"
            )
            != QMessageBox.Yes
        ):
            return
        self.session = core.UnifiedSession.create_default()
        self.current_file = None
        self._apply_session_to_ui()
        self.mark_dirty()

    def open_session(self, path: Path | None = None, quiet: bool = False) -> None:
        if path is None:
            name, _ = QFileDialog.getOpenFileName(
                self, "작업 파일 열기", "", "작업 파일 (*.json)"
            )
            if not name:
                return
            path = Path(name)
        try:
            self.session = core.UnifiedSession.load(path)
        except (OSError, ValueError) as exc:
            if not quiet:
                QMessageBox.warning(self, APP_TITLE, f"작업 파일을 열 수 없습니다.\n{exc}")
            self.session = core.UnifiedSession.create_default()
        else:
            if path != core.autosave_path():
                self.current_file = path
        self._apply_session_to_ui()

    def save_session(self, ask: bool = False) -> None:
        if ask or self.current_file is None:
            name, _ = QFileDialog.getSaveFileName(
                self,
                "작업 파일 저장",
                "creative-prompt-workspace.json",
                "작업 파일 (*.json)",
            )
            if not name:
                return
            self.current_file = Path(name)
        self.session.save(self.current_file)
        self.statusBar().showMessage(f"저장 완료: {self.current_file} (웹 스튜디오 호환)", 4000)

    def closeEvent(self, event) -> None:  # noqa: N802
        self._write_autosave()
        super().closeEvent(event)


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName(APP_TITLE)
    win = MainWindow(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
