"use client";

import { ModelWizard } from "@/components/model-wizard";
import { PageHeader } from "@/components/page-header";
import { QuickCreate } from "@/components/quick-create";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function CreatePage() {
  return (
    <>
      <PageHeader title="Create asset" description="Every result shows up as it is made. Local models only, licences checked by the pipelines" />
      <Tabs defaultValue="model" className="p-4">
        <TabsList>
          <TabsTrigger value="model">3D model</TabsTrigger>
          <TabsTrigger value="picture">Picture</TabsTrigger>
          <TabsTrigger value="sound">Music &amp; sound</TabsTrigger>
          <TabsTrigger value="material">Material</TabsTrigger>
          <TabsTrigger value="metahuman">MetaHuman</TabsTrigger>
        </TabsList>
        <TabsContent value="model" className="pt-4">
          <ModelWizard />
        </TabsContent>
        <TabsContent value="picture" className="pt-4">
          <QuickCreate
            commands={[
              { path: ["image", "concept"], label: "Concept art" },
              { path: ["image", "reference"], label: "Orthographic reference" },
              { path: ["image", "texture"], label: "Texture reference" },
              { path: ["image", "ui"], label: "UI and icons" },
              { path: ["image", "marketing"], label: "Marketing art" },
              { path: ["image", "import"], label: "Put in Unreal" },
            ]}
          />
        </TabsContent>
        <TabsContent value="sound" className="pt-4">
          <QuickCreate
            commands={[
              { path: ["audio", "music"], label: "Music (ACE-Step)" },
              { path: ["audio", "stinger"], label: "Stinger" },
              { path: ["audio", "ambience"], label: "Ambience loop" },
              { path: ["audio", "validate"], label: "Check loudness" },
            ]}
          />
        </TabsContent>
        <TabsContent value="material" className="pt-4">
          <QuickCreate
            commands={[
              { path: ["content", "polyhaven"], label: "Poly Haven surface", note: "Download a CC0 surface, register it, and make its material in our palette" },
              { path: ["content", "repaint"], label: "Palette repaint" },
              { path: ["content", "picture"], label: "Picture from Unreal" },
            ]}
          />
        </TabsContent>
        <TabsContent value="metahuman" className="pt-4">
          <QuickCreate
            commands={[
              { path: ["metahuman", "create"], label: "Create" },
              { path: ["metahuman", "portrait"], label: "Portraits" },
              { path: ["metahuman", "export"], label: "Export body" },
              { path: ["metahuman", "dress"], label: "Dress" },
              { path: ["metahuman", "assemble"], label: "Assemble" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
