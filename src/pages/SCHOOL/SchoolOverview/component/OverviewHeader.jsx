import React from "react"
import { LayoutDashboard } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

function OverviewHeader() {
  return <PageTitleBar icon={<LayoutDashboard size={20} />} title="Tổng quan vận hành bán trú" />
}

export default OverviewHeader
