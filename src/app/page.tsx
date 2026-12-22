import PromptStudio from "@/components/PromptStudio";
import { loadSuiteBundleFromDisk } from "@/lib/templates-loader";

export default function HomePage() {
  const suite = loadSuiteBundleFromDisk();
  return <PromptStudio suite={suite} />;
}
