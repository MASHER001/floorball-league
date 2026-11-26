import { useState } from 'react';

function Teams() {
  const [teams, setTeams] = useState([]);
  const [newTeam, setNewTeam] = useState({
    name: '',
    coach: '',
    location: '',
    foundedYear: '',
    logoUrl: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setTeams([...teams, newTeam]);
    setNewTeam({ name: '', coach: '', location: '', foundedYear: '', logoUrl: '' });
  };

  return (
    <section>
      <h2>Register New Team</h2>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Team Name"
          value={newTeam.name}
          onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
          required
        />
        <input
          placeholder="Coach"
          value={newTeam.coach}
          onChange={(e) => setNewTeam({ ...newTeam, coach: e.target.value })}
          required
        />
        <input
          placeholder="Location"
          value={newTeam.location}
          onChange={(e) => setNewTeam({ ...newTeam, location: e.target.value })}
          required
        />
        <input
          placeholder="Founded Year"
          value={newTeam.foundedYear}
          onChange={(e) => setNewTeam({ ...newTeam, foundedYear: e.target.value })}
          required
        />
        <input
          placeholder="Logo URL"
          value={newTeam.logoUrl}
          onChange={(e) => setNewTeam({ ...newTeam, logoUrl: e.target.value })}
        />
        <button type="submit">Add Team</button>
      </form>

      <h3>Teams List</h3>
      <ul>
        {teams.map((team, index) => (
          <li key={index}>
            {team.logoUrl && <img src={team.logoUrl} alt={team.name} width="40" />}
            {team.name} - Coach: {team.coach} ({team.location}, {team.foundedYear})
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Teams;
