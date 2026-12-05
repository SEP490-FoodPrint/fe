import React from "react"
import PropTypes from "prop-types"
import { Building2, Link2, Truck } from "lucide-react"
import { FilterPills, PageTitleBar } from "src/components/ListToolbar"
import styles from "./WorkspaceHeader.module.scss"

function WorkspaceHeader({ activeView, onChangeView }) {
  const isRelationships = activeView === "relationships"

  return (
    <header className={styles.header}>
      <PageTitleBar icon={<Truck size={20} />} title="Nhà cung cấp" />
      <FilterPills
        ariaLabel="Chọn danh sách hiển thị"
        value={isRelationships ? "relationships" : "suppliers"}
        onChange={onChangeView}
        items={[
          { id: "suppliers", label: "Tìm nhà cung cấp", icon: <Building2 size={15} /> },
          { id: "relationships", label: "Đối tác của trường", icon: <Link2 size={15} /> },
        ]}
      />
    </header>
  )
}

WorkspaceHeader.propTypes = {
  activeView: PropTypes.string.isRequired,
  onChangeView: PropTypes.func.isRequired,
}

export default WorkspaceHeader
