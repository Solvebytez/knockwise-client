"use client"

import { useRouter } from "next/navigation"
import { UserTypeCard } from "@/components/user-type-card"
import { AuthLayout } from "@/components/auth-layout"

export default function SelectUserTypePage() {
  const router = useRouter()

  const handleUserTypeSelect = (userType: "SuperAdmin" | "SubAdmin" | "SalesRep") => {
    localStorage.setItem("selectedUserType", userType)
    router.push("/login")
  }

  return (
    <AuthLayout step={1} totalSteps={2}>
      <div className="space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-blue-600 mb-2">Welcome to KnockWise</h1>
          <p className="text-gray-600">Select your user type to continue</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <UserTypeCard
            title="Super Admin"
            description="You and your partner. See every brokerage, team, and realtor."
            icon="👨‍💼"
            onClick={() => handleUserTypeSelect("SuperAdmin")}
          />
          <UserTypeCard
            title="Team Leader"
            description="Manage your realtors, assign door-knocking, and see who is working"
            icon="👨‍💼"
            onClick={() => handleUserTypeSelect("SubAdmin")}
          />
          <UserTypeCard
            title="Realtor"
            description="Access your assigned territories and log door knocks"
            icon="👤"
            onClick={() => handleUserTypeSelect("SalesRep")}
          />
        </div>

        <div className="text-center text-sm text-gray-500">
          <p>Choose your role to access the appropriate dashboard and features.</p>
        </div>
      </div>
    </AuthLayout>
  )
}
