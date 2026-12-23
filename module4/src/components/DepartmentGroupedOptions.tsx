import { DepartmentSummary } from '../data/mockData';
import { groupDepartmentsByWorkgroup } from '../data/unitHeadScope';

interface DepartmentGroupedOptionsProps {
  departments: DepartmentSummary[];
}

/**
 * Native <optgroup> list grouped by CAMT workgroup for <select> dropdowns.
 */
export const DepartmentGroupedOptions = ({ departments }: DepartmentGroupedOptionsProps) => {
  const groups = groupDepartmentsByWorkgroup(departments);
  return (
    <>
      {groups.map((group) => (
        <optgroup key={group.groupLabel} label={group.groupLabel}>
          {group.items.map((dept) => (
            <option key={dept.code} value={dept.code}>
              {dept.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
};
