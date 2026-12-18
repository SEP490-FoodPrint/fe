import React from "react"
import PropTypes from "prop-types"
import { LayoutDashboard } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

function OverviewHeader({ title = "Tổng quan vận hành bán trú", actions = null }) {
  return (
    <PageTitleBar
      icon={<LayoutDashboard size={20} />}
      title={title}
      actions={actions}
    />
  )
}

OverviewHeader.propTypes = {
  title: PropTypes.string,
  actions: PropTypes.node,
}

export default OverviewHeader
