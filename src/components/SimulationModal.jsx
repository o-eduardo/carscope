import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import ScenarioModal from './scenario/ScenarioModal';

export default function SimulationModal({ veiculo, onClose }) {
  const { addScenario } = useApp();
  const [scenarioId, setScenarioId] = useState(null);
  const createdRef = useRef(false);

  useEffect(() => {
    if (createdRef.current) return;
    createdRef.current = true;
    const id = addScenario(veiculo.id);
    setScenarioId(id);
  }, [addScenario, veiculo.id]);

  const handleClose = () => {
    onClose(scenarioId);
  };

  if (!scenarioId) return null;

  return (
    <ScenarioModal
      scenarioId={scenarioId}
      veiculo={veiculo}
      mode="edit"
      onClose={handleClose}
    />
  );
}
