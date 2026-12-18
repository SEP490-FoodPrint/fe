import React from "react"
import PropTypes from "prop-types"
import { Dialog, DialogTitle } from "@mui/material"
import ClassAllergyEditor from "src/pages/SCHOOL/HomeroomAllergies/component/ClassAllergyEditor"

/**
 * Hộp thoại cập nhật nhanh dị ứng của lớp ngay trên màn Tổng quan lớp.
 */
export default function ClassAllergyDialog({ open, onClose, onSaved, allergies, maxStudents }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Cập nhật dị ứng của lớp</DialogTitle>
      <ClassAllergyEditor
        active={open}
        variant="dialog"
        allergies={allergies}
        maxStudents={maxStudents}
        onCancel={onClose}
        onSaved={onSaved}
      />
    </Dialog>
  )
}

ClassAllergyDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func,
  allergies: PropTypes.arrayOf(PropTypes.object),
  maxStudents: PropTypes.number,
}
