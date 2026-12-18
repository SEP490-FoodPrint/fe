import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { UserPlus, Users } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

function AccountHeader({ onCreateAccount }) {
  return (
    <PageTitleBar
      icon={<Users size={20} />}
      title="Quản lý tài khoản"
      actions={
        <Button
          type="button"
          variant="contained"
          disableElevation
          startIcon={<UserPlus size={17} aria-hidden="true" />}
          onClick={onCreateAccount}
        >
          Thêm tài khoản
        </Button>
      }
    />
  )
}

AccountHeader.propTypes = {
  onCreateAccount: PropTypes.func.isRequired,
}

export default AccountHeader
