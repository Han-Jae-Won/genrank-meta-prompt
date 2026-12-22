"""Python 코어 엔진 & PySide6 데스크톱 GUI 테스트 (TypeScript 기준 결과와 100% 일치 검증 포함)."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "desktop"))

import core  # noqa: E402


class PythonEngineParityAndHelpTest(unittest.TestCase):
    def test_matches_typescript_default_examples_word_for_word(self):
        examples_dir = REPO_ROOT / "examples" / "defaults"
        catalog = core.load_catalog()
        checked = 0
        for p in catalog["packs"]:
            pid = p["id"]
            manifest = core.load_pack_manifest(pid)
            for step in core.all_prompt_steps(manifest):
                sid = step["id"]
                expected_file = examples_dir / pid / f"{sid}.md"
                self.assertTrue(expected_file.exists(), f"기준 파일 없음: {expected_file}")
                expected = expected_file.read_text(encoding="utf-8")
                actual = core.render_prompt(pid, sid)
                self.assertEqual(expected, actual, f"불일치: {pid}/{sid}")
                checked += 1
        self.assertGreaterEqual(checked, 39)

    def test_splitter_and_intelligence_help(self):
        sample = (
            "```\\n### TRACK 1 — 메인\\nStyle: pop\\nNOTE: 메모\\n```\\n"
            "### SHOT 2 — 오프닝\\nShot: wide\\nAvoid: morphing\\nEDIT: 자막\\n\\n| 표 |"
        ).replace("\\n", "\n")
        blocks = core.split_blocks(sample)
        self.assertEqual([b.kind for b in blocks], ["TRACK", "SHOT"])
        self.assertNotIn("NOTE:", core.block_clean_prompt(blocks[0]))
        self.assertNotIn("EDIT:", core.block_clean_prompt(blocks[1]))
        self.assertNotIn("표", blocks[1].body)

        kb = core.load_help_kb()
        hits = core.search_help_kb(kb, "Suno 가사 발음")
        self.assertTrue(len(hits) >= 1)
        self.assertEqual(hits[0]["id"], "suno_tips")

    def test_unified_session_roundtrip(self):
        s = core.UnifiedSession.create_default()
        s.active_pack = "naming"
        s.pack_states["naming"].values["concept_desc"] = "공구 대여 앱"
        reloaded = core.UnifiedSession.from_json(s.to_json())
        self.assertEqual(reloaded.active_pack, "naming")
        self.assertEqual(reloaded.pack_states["naming"].values["concept_desc"], "공구 대여 앱")

    def test_pyside6_gui_offscreen_smoke(self):
        try:
            import PySide6  # noqa: F401
        except ImportError:
            self.skipTest("PySide6 미설치 환경")

        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        from PySide6.QtWidgets import QApplication
        import app as gui_app

        with tempfile.TemporaryDirectory() as tmp:
            orig_autosave = core.autosave_path
            core.autosave_path = lambda: Path(tmp) / "autosave.json"
            try:
                qt = QApplication.instance() or QApplication([])
                win = gui_app.MainWindow()

                # 기본 카테고리 원샷 렌더링 확인
                self.assertEqual(win.session.active_pack, core.load_catalog()["default_pack"])
                self.assertIn("PART 1", win.prompt_tab.preview.toPlainText())

                # 프리셋 적용 및 전 카테고리 주제 공유
                preset = win.current_pack_meta()["presets"][0]
                win._apply_preset(preset)
                win._sync_topic_across_packs()
                self.assertTrue(win.session.pack_states["music"].values["theme"])
                self.assertTrue(win.session.pack_states["slogan"].values["brand_context"])

                # 음악 탭 전환 & 상세 모드 토글
                win.switch_pack("music")
                win.easy_chk.setChecked(False)
                self.assertIn("Suno", win.coach_text.toPlainText())

                # 분할 도우미 동작 확인
                win.tabs.setCurrentIndex(1)
                win.splitter_tab._load_sample()
                self.assertEqual(win.splitter_tab.list_widget.count(), 2)
                win.splitter_tab.copy_current(advance=True)
                self.assertEqual(win.splitter_tab.list_widget.currentRow(), 1)

                # 인텔리전스 도움말 검색 확인
                win.tabs.setCurrentIndex(2)
                win.help_tab.search_input.setText("얼굴 고정")
                self.assertIn("Character DNA", win.help_tab.results_view.toPlainText())

                win._write_autosave()
                self.assertTrue((Path(tmp) / "autosave.json").exists())
                win.close()
                qt.processEvents()
            finally:
                core.autosave_path = orig_autosave


if __name__ == "__main__":
    unittest.main()
