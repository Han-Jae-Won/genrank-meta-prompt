package studio.app

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import studio.engine.BlockSplitter
import studio.engine.CoachDiagnosis
import studio.engine.HelpFaqItem
import studio.engine.IntelligenceCoach
import studio.engine.Manifest
import studio.engine.PackMeta
import studio.engine.PackPreset
import studio.engine.PackSessionState
import studio.engine.RenderError
import studio.engine.SplitBlock
import studio.engine.StepSpec
import studio.engine.SuiteEngine
import studio.engine.UnifiedSession
import studio.engine.VariableSpec
import java.io.File

class MainViewModel(app: Application) : AndroidViewModel(app) {
    val engine = SuiteEngine { path ->
        runCatching {
            app.assets.open(path).bufferedReader(Charsets.UTF_8).use { it.readText() }
        }.getOrNull()
    }

    private val autosaveFile = File(app.filesDir, "autosave_v2.json")
    private var saveJob: Job? = null

    var session by mutableStateOf(loadAutosave())
        private set
    var stepIndex by mutableIntStateOf(0)
    var blockIndex by mutableIntStateOf(0)
    var helpQuery by mutableStateOf("")

    val activePackId: String
        get() = session.activePack.takeIf { it in engine.manifests } ?: engine.catalog.defaultPack

    val activePackMeta: PackMeta get() = engine.packMeta(activePackId)
    val activeManifest: Manifest get() = engine.manifest(activePackId)
    val activeSteps: List<StepSpec> get() = activeManifest.allSteps

    val currentStep: StepSpec
        get() = activeSteps[stepIndex.coerceIn(0, activeSteps.lastIndex)]

    val packState: PackSessionState
        get() = session.packStates[activePackId]
            ?: PackSessionState(values = activeManifest.defaultValues())

    val blocks: List<SplitBlock>
        get() = BlockSplitter.split(packState.blocksOutput)

    val visibleVariables: List<VariableSpec>
        get() {
            if (!session.easyMode) return activeManifest.variables
            val easySet = activePackMeta.easyVariables.toSet()
            val filtered = activeManifest.variables.filter { it.id in easySet }
            return filtered.ifEmpty { activeManifest.variables.take(3) }
        }

    val hiddenVariableCount: Int
        get() = (activeManifest.variables.size - visibleVariables.size).coerceAtLeast(0)

    val promptResult: Result<String>
        get() = try {
            Result.success(
                engine.render(activePackId, currentStep.id, packState.values, packState.inputs)
            )
        } catch (e: RenderError) {
            Result.failure(e)
        }

    val coach: CoachDiagnosis
        get() = IntelligenceCoach.diagnose(
            packMeta = activePackMeta,
            manifest = activeManifest,
            step = currentStep,
            values = packState.values,
            inputs = packState.inputs,
            helpKb = engine.helpKb,
            easyMode = session.easyMode,
        )

    val filteredHelpItems: List<HelpFaqItem>
        get() = IntelligenceCoach.searchHelp(engine.helpKb, helpQuery)

    fun selectPack(packId: String) {
        if (packId !in engine.manifests) return
        session = session.copy(activePack = packId)
        stepIndex = 0
        blockIndex = 0
        scheduleSave()
    }

    fun setEasyMode(enabled: Boolean) {
        session = session.copy(easyMode = enabled)
        scheduleSave()
    }

    fun value(id: String): String = packState.values[id] ?: ""

    fun setValue(id: String, value: String) {
        updatePackState(packState.copy(values = packState.values + (id to value)))
    }

    fun applyPreset(preset: PackPreset) {
        updatePackState(packState.copy(values = packState.values + preset.values))
    }

    fun syncTopicAcrossAllPacks(): Boolean {
        val primaryKey = IntelligenceCoach.findPrimaryTextVarId(activeManifest) ?: return false
        val topic = packState.values[primaryKey].orEmpty().trim()
        if (topic.isEmpty()) return false

        val updated = session.packStates.mapValues { (pid, st) ->
            val mf = engine.manifest(pid)
            val targetKey = IntelligenceCoach.findPrimaryTextVarId(mf)
            if (targetKey != null) st.copy(values = st.values + (targetKey to topic)) else st
        }
        session = session.copy(packStates = updated)
        scheduleSave()
        return true
    }

    fun input(id: String): String = packState.inputs[id] ?: ""

    fun setInput(id: String, text: String) {
        updatePackState(packState.copy(inputs = packState.inputs + (id to text)))
    }

    fun setBlocksOutput(text: String) {
        blockIndex = 0
        updatePackState(packState.copy(blocksOutput = text, doneBlocks = emptyList()))
    }

    fun loadSampleBlocks() {
        setBlocksOutput(SAMPLE_BLOCKS)
    }

    fun takeCurrentBlock(advance: Boolean): SplitBlock? {
        val list = blocks
        val b = list.getOrNull(blockIndex) ?: return null
        val nextDone = (packState.doneBlocks + blockIndex).distinct()
        updatePackState(packState.copy(doneBlocks = nextDone))
        if (advance && blockIndex + 1 < list.size) {
            blockIndex += 1
        }
        return b
    }

    fun toggleBlockDone(index: Int) {
        val cur = packState.doneBlocks.toSet()
        val next = if (index in cur) cur - index else cur + index
        updatePackState(packState.copy(doneBlocks = next.toList()))
    }

    fun resetAll() {
        session = UnifiedSession.createDefault(engine)
        stepIndex = 0
        blockIndex = 0
        scheduleSave()
    }

    fun exportJson(): String = session.toJson()

    private fun updatePackState(newState: PackSessionState) {
        session = session.copy(packStates = session.packStates + (activePackId to newState))
        scheduleSave()
    }

    private fun loadAutosave(): UnifiedSession =
        runCatching { UnifiedSession.fromJson(autosaveFile.readText(Charsets.UTF_8), engine) }
            .getOrElse { UnifiedSession.createDefault(engine) }

    private fun scheduleSave() {
        saveJob?.cancel()
        val snapshot = session
        saveJob = viewModelScope.launch(Dispatchers.IO) {
            delay(600)
            runCatching { autosaveFile.writeText(snapshot.toJson(), Charsets.UTF_8) }
        }
    }

    companion object {
        private val SAMPLE_BLOCKS = """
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
        """.trimIndent()
    }
}
